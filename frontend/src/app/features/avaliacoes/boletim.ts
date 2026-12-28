import {
  Component,
  computed,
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
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { PercentualPipe } from '../frequencia/percentual';
import { TOM_RESULTADO } from '../ano-letivo/modelos';
import { PapelTopo } from '../configuracoes/papel-timbrado';
import { AvaliacoesService } from './avaliacoes.service';
import { Boletim, TOM_LIVRO } from './modelos';
import { NotaPipe } from './nota';

/** Boletim do aluno em um livro. O PDF sai pela impressão do navegador até existir o backend (D17). */
@Component({
  imports: [
    Campo,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    NotaPipe,
    PapelTopo,
    PercentualPipe,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './boletim.html',
  styleUrl: './boletim.scss',
})
export class PaginaBoletim {
  private readonly servico = inject(AvaliacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly formulario = viewChild(FormGroupDirective);
  readonly turmaId = input.required<string>();
  readonly alunoId = input.required<string>();

  protected readonly tons = TOM_LIVRO;
  protected readonly tonsResultado = TOM_RESULTADO;
  protected readonly hoje = hojeIso();
  protected readonly ocupado = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({ texto: ['', TEXTO] });
  protected readonly pagina = resource({
    params: () => ({ turmaId: this.turmaId(), alunoId: Number(this.alunoId()) }),
    loader: ({ params }) => this.servico.boletim(params.turmaId, params.alunoId),
  });

  protected readonly temOpcional = computed(
    () =>
      this.pagina.hasValue() &&
      this.pagina.value().resultados.some((r) => r.situacao === 'DISPENSADA'),
  );

  protected imprimir(): void {
    window.print();
  }
  protected async observar(): Promise<void> {
    if (!conferir(this.form, this.raiz)) return;
    const { texto } = this.form.getRawValue();
    const ok = await this.executar('boletim.observacao_salva', (t, a) =>
      this.servico.observar(t, a, texto),
    );
    // `reset` sozinho manteria o formulário como enviado, e o campo vazio já nasceria com erro.
    if (ok) this.formulario()?.resetForm();
  }
  protected async remover(id: number): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'boletim.remover_titulo',
      texto: 'boletim.remover_texto',
      confirmar: 'boletim.remover',
    });
    if (ok)
      await this.executar('boletim.observacao_removida', (t, a) =>
        this.servico.removerObservacao(t, a, id),
      );
  }

  private async executar(
    aviso: string,
    acao: (turmaId: string, alunoId: number) => Promise<Boletim>,
  ): Promise<boolean> {
    if (this.ocupado()) return false;
    this.ocupado.set(true);
    try {
      this.pagina.set(await acao(this.turmaId(), Number(this.alunoId())));
      this.avisos.sucesso(aviso);
      return true;
    } catch (e) {
      this.avisos.erro(e);
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
