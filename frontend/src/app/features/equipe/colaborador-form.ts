import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { CamposEndereco } from '../../shared/campos-endereco';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { hojeIso, validaData } from '../../shared/formatos';
import {
  camposPessoa,
  conferir,
  confirmarSaida,
  paraEnvio,
  paraFormulario,
} from '../../shared/formularios';
import { grupoHorario, ListaHorarios } from '../../shared/horarios';
import { LivrosService } from '../materiais/livros.service';
import { EquipeService } from './equipe.service';
import { JanelaAcesso } from './janela-acesso';
import { CARGOS, Colaborador, TipoEquipe } from './modelos';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposEndereco,
    Estado,
    ListaHorarios,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './colaborador-form.html',
  styles: `
    fieldset {
      margin: 0;
      padding: 0;
      border: 0;
      min-width: 0;
    }
    legend {
      padding: 0;
      font-weight: 600;
    }
    .opcoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0 24px;
    }
    .erro {
      color: var(--erro);
    }
  `,
})
export class ColaboradorForm {
  private readonly servico = inject(EquipeService);
  private readonly livros = inject(LivrosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly tipo = input.required<TipoEquipe>();
  readonly id = input<string>();

  protected readonly cargos = CARGOS;
  protected readonly salvando = signal(false);
  protected readonly pagina = resource({
    params: () => ({ tipo: this.tipo(), id: this.id() }),
    loader: async ({ params }) => {
      const [idiomas, atual] = await Promise.all([
        this.livros.idiomas(),
        params.id ? this.servico.obter(params.tipo, Number(params.id)) : null,
      ]);
      return { idiomas: idiomas.map((i) => i.nome), atual };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly form = this.fb.nonNullable.group({
    ...camposPessoa(this.fb),
    admissao: [hojeIso(), [Validators.required, validaData]],
    desligamento: ['', validaData],
    ativo: [true],
    cargo: [''],
    setor: [''],
    formacao: [''],
    idiomas: this.fb.nonNullable.control<string[]>([]),
    disponibilidade: this.fb.array([grupoHorario(this.fb)]),
  });

  constructor() {
    this.form.controls.disponibilidade.clear();
    effect(() => {
      const especifico =
        this.tipo() === 'professores' ? this.form.controls.idiomas : this.form.controls.cargo;
      especifico.setValidators(Validators.required);
      especifico.updateValueAndValidity();
      const d = this.dados();
      if (d) this.preencher(d.atual);
    });
  }

  protected alternarIdioma(nome: string, marcado: boolean): void {
    const c = this.form.controls.idiomas;
    c.setValue(marcado ? [...c.value, nome] : c.value.filter((i) => i !== nome));
    c.markAsDirty();
    c.markAsTouched();
  }

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form)) return;
    const envio = paraEnvio(this.form.getRawValue());
    const atual = this.dados()?.atual;
    this.salvando.set(true);
    try {
      const c = await (atual
        ? this.servico.gravar(this.tipo(), atual.id, envio)
        : this.servico.criar(this.tipo(), envio));
      this.form.markAsPristine();
      // Só quem trabalha na escola recebe acesso.
      const novo = !atual && c.ativo;
      if (!novo) this.avisos.sucesso('equipe.salvo', { codigo: c.codigo });
      await this.router.navigate(['/' + this.tipo(), c.id], { replaceUrl: true });
      if (novo) this.janela.open(JanelaAcesso, { data: c, maxWidth: 480 });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);

  private preencher(c: Colaborador | null): void {
    if (!c) return;
    this.form.controls.disponibilidade.clear();
    this.form.patchValue({ ...paraFormulario(c), disponibilidade: [] });
    for (const d of c.disponibilidade)
      this.form.controls.disponibilidade.push(grupoHorario(this.fb, d));
    this.form.markAsPristine();
  }
}
