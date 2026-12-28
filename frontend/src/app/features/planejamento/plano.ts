import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, FormGroupDirective, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { DataAulaPipe } from '../frequencia/data-aula';
import { CamposPlano } from './campos-plano';
import { PlanoDaAula, segundaDe, TOM_PLANO } from './modelos';
import { PlanejamentoService } from './planejamento.service';

/** Planejamento de uma aula: o professor escreve, a coordenação comenta e pede ajustes. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposPlano,
    DataAulaPipe,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './plano.html',
  styles: `
    .texto {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    summary {
      cursor: pointer;
      padding: 8px 0;
      font-weight: 600;
    }
  `,
})
export class PaginaPlano {
  private readonly servico = inject(PlanejamentoService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly formComentario = viewChild('envioComentario', { read: FormGroupDirective });
  readonly turmaId = input.required<string>();
  readonly data = input.required<string>();

  protected readonly tons = TOM_PLANO;
  protected readonly ocupado = signal(false);
  protected readonly plano = this.fb.group({
    conteudo: ['', TEXTO],
    objetivos: '',
    atividades: '',
    material: '',
  });
  protected readonly comentario = this.fb.group({ texto: ['', TEXTO] });
  protected readonly pagina = resource({
    params: () => ({ turmaId: Number(this.turmaId()), data: this.data() }),
    loader: ({ params }) => this.servico.obter(params.turmaId, params.data),
  });
  protected readonly aula = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly semana = computed(() => segundaDe(this.data()));
  private mostrada = '';

  constructor() {
    effect(() => {
      const a = this.aula();
      if (a) this.preencher(a);
    });
  }

  private preencher(a: PlanoDaAula): void {
    const chave = a.turmaId + a.data;
    const outra = chave !== this.mostrada;
    this.mostrada = chave;
    if (outra) this.comentario.reset();
    // Comentar não pode apagar o planejamento que a pessoa está escrevendo.
    if (!outra && this.plano.dirty) return;
    const { conteudo = '', objetivos = '', atividades = '', material = a.livro } = a.plano ?? {};
    this.plano.reset({ conteudo, objetivos, atividades, material });
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.plano, this.raiz)) return;
    const vistos = this.aula()!.plano?.comentarios.length ?? 0;
    const envio = { ...this.plano.getRawValue(), vistos };
    await this.executar(
      'planejamento.salvo',
      (t, d) => this.servico.gravar(t, d, envio),
      () => this.plano.markAsPristine(),
    );
  }

  protected async comentar(pedeAjuste: boolean): Promise<void> {
    if (!conferir(this.comentario, this.raiz.querySelector('.comentar')!.parentElement!)) return;
    const { texto } = this.comentario.getRawValue();
    await this.executar(
      pedeAjuste ? 'planejamento.ajuste_pedido' : 'planejamento.comentado',
      (t, d) => this.servico.comentar(t, d, texto, pedeAjuste),
      // `reset` sozinho manteria o formulário como enviado, e o campo vazio já nasceria com erro.
      () => this.formComentario()?.resetForm(),
    );
  }

  private async executar(
    aviso: string,
    acao: (turmaId: number, data: string) => Promise<PlanoDaAula>,
    depois: () => void,
  ): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const aula = await acao(Number(this.turmaId()), this.data());
      depois();
      this.pagina.set(aula);
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  podeSair = () =>
    confirmarSaida(this.plano.dirty ? this.plano : this.comentario, this.confirmacao);
}
