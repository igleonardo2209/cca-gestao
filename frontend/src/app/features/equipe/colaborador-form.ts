import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiDeleteOutline } from '@mdi/js';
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
import { Icone } from '../../shared/icone';
import { LivrosService } from '../materiais/livros.service';
import { EquipeService } from './equipe.service';
import { CARGOS, Colaborador, DIAS, Disponibilidade, TipoEquipe } from './modelos';

function terminaDepois(g: AbstractControl): ValidationErrors | null {
  const [inicio, fim] = [g.get('inicio')!.value, g.get('fim')!];
  if (inicio && fim.value && fim.value <= inicio) fim.setErrors({ ordem: true });
  else if (fim.hasError('ordem')) fim.updateValueAndValidity({ onlySelf: true });
  return null;
}

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposEndereco,
    Estado,
    Icone,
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
    .horario {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 48px;
      gap: 8px 12px;
      max-width: 640px;
    }
    .horario button {
      margin-top: 4px;
    }
    .erro {
      color: var(--erro);
    }
    @media (max-width: 767px) {
      .horario {
        grid-template-columns: 1fr 1fr 48px;
      }
      .horario mat-form-field {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class ColaboradorForm {
  private readonly servico = inject(EquipeService);
  private readonly livros = inject(LivrosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly tipo = input.required<TipoEquipe>();
  readonly id = input<string>();

  protected readonly cargos = CARGOS;
  protected readonly dias = DIAS;
  protected readonly iconeRemover = mdiDeleteOutline;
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
    disponibilidade: this.fb.array([this.linha()]),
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

  protected get linhas() {
    return this.form.controls.disponibilidade.controls;
  }

  protected alternarIdioma(nome: string, marcado: boolean): void {
    const c = this.form.controls.idiomas;
    c.setValue(marcado ? [...c.value, nome] : c.value.filter((i) => i !== nome));
    c.markAsDirty();
    c.markAsTouched();
  }

  protected incluir(): void {
    this.form.controls.disponibilidade.push(this.linha());
    this.form.markAsDirty();
    setTimeout(() => document.getElementById(`dia-${this.linhas.length - 1}`)?.focus());
  }

  protected remover(i: number): void {
    this.form.controls.disponibilidade.removeAt(i);
    this.form.markAsDirty();
    setTimeout(() => document.getElementById('incluir')?.focus());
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
      this.avisos.sucesso('equipe.salvo', { codigo: c.codigo });
      await this.router.navigate(['/' + this.tipo(), c.id], { replaceUrl: true });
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
    for (const d of c.disponibilidade) this.form.controls.disponibilidade.push(this.linha(d));
    this.form.markAsPristine();
  }

  private linha(d: Disponibilidade = { dia: 1, inicio: '', fim: '' }) {
    return this.fb.nonNullable.group(
      {
        dia: [d.dia],
        inicio: [d.inicio, Validators.required],
        fim: [d.fim, Validators.required],
      },
      { validators: terminaDepois },
    );
  }
}
