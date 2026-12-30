import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
import { AvisosService } from '../../core/avisos.service';
import { Anexos } from '../../shared/anexos';
import { Anexo } from '../../shared/anexos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { dataValida, hojeIso, validaData } from '../../shared/formatos';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { TurmasService } from '../turmas/turmas.service';
import { CalendarioService } from './calendario.service';
import { DadosEvento, semAula, TIPOS_EVENTO, TipoEvento } from './modelos';

/** Aponta o erro no campo do fim, que é o que a pessoa corrige. */
function depoisDoInicio(c: AbstractControl): ValidationErrors | null {
  const f = c.parent?.value as Record<string, string | boolean> | undefined;
  if (!f || !c.value) return null;
  if (c === c.parent?.get('fim')) return c.value < f['inicio'] ? { ordem: true } : null;
  return f['fim'] === f['inicio'] && c.value <= f['horaInicio'] ? { ordem: true } : null;
}

@Component({
  imports: [
    Anexos,
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './evento-form.html',
  styles: `
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 4px;
      padding: 0;
      font-weight: 600;
    }
  `,
})
export class EventoForm {
  private readonly servico = inject(CalendarioService);
  private readonly turmasServico = inject(TurmasService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  readonly id = input<string>();
  /** Dia que estava aberto no calendário. */
  readonly data = input<string>();

  private readonly envio = viewChild(Anexos);
  protected readonly tipos = TIPOS_EVENTO;
  protected readonly salvando = signal(false);
  protected readonly tentou = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id() ?? 0),
    loader: async ({ params }) => {
      const [turmas, evento] = await Promise.all([
        this.turmasServico.listar(),
        params ? this.servico.obter(params) : null,
      ]);
      const marcadas = evento?.turmas.map((t) => t.id) ?? [];
      return {
        turmas: turmas.filter((t) => t.situacao === 'ATIVA' || marcadas.includes(t.id)),
        evento,
      };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly form = this.fb.nonNullable.group({
    tipo: ['' as TipoEvento | '', Validators.required],
    titulo: ['', TEXTO],
    descricao: [''],
    inicio: ['', [Validators.required, validaData]],
    fim: ['', [Validators.required, validaData, depoisDoInicio]],
    inteiro: [true],
    horaInicio: [{ value: '', disabled: true }, Validators.required],
    horaFim: [{ value: '', disabled: true }, [Validators.required, depoisDoInicio]],
    geral: [true],
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly geral = computed(() => this.valores().geral ?? true);
  protected readonly suspende = computed(() => semAula(this.valores().tipo ?? ''));
  protected readonly thematic = computed(() => this.valores().tipo === 'THEMATIC');
  protected readonly inteiro = computed(() => this.valores().inteiro ?? true);
  protected readonly anexos = linkedSignal<Anexo[]>(() => this.dados()?.evento?.anexos ?? []);
  protected readonly turmaIds = linkedSignal<number[]>(
    () => this.dados()?.evento?.turmas.map((t) => t.id) ?? [],
  );

  constructor() {
    effect(() => {
      const d = this.dados();
      if (!d) return;
      const e = d.evento;
      const dia = this.data();
      const inicio = dia && dataValida(dia) ? dia : hojeIso();
      this.form.patchValue(e ? { ...e, inteiro: !e.horaInicio } : { inicio, fim: inicio });
      this.ajustar();
      this.form.markAsPristine();
    });
  }

  /** Feriado e recesso são sempre de dia inteiro. */
  protected ajustar(): void {
    const { tipo, inteiro, horaInicio, horaFim } = this.form.controls;
    if (semAula(tipo.value)) inteiro.setValue(true);
    for (const c of [horaInicio, horaFim])
      if (inteiro.value) c.disable();
      else c.enable();
    this.conferirOrdem();
  }
  /** O fim depende do início: muda um, confere o outro. */
  protected conferirOrdem(): void {
    this.form.controls.fim.updateValueAndValidity();
    this.form.controls.horaFim.updateValueAndValidity();
  }
  /** Ao mudar o início, o fim acompanha se ficaria antes dele. */
  protected mudarInicio(): void {
    const { inicio, fim } = this.form.controls;
    if (dataValida(inicio.value) && fim.value < inicio.value) fim.setValue(inicio.value);
    this.conferirOrdem();
  }
  protected marcar(id: number): void {
    this.turmaIds.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    this.form.markAsDirty();
  }
  protected mudarAnexos(lista: Anexo[]): void {
    this.anexos.set(lista);
    this.form.markAsDirty();
  }

  protected async salvar(): Promise<void> {
    this.tentou.set(true);
    if (this.salvando() || this.envio()?.ocupado() || !conferir(this.form)) return;
    if (!this.geral() && !this.turmaIds().length) return;
    const { inteiro, geral, ...v } = this.form.getRawValue();
    const envio: DadosEvento = {
      ...v,
      tipo: v.tipo as TipoEvento,
      horaInicio: inteiro ? '' : v.horaInicio,
      horaFim: inteiro ? '' : v.horaFim,
      turmaIds: geral ? [] : this.turmaIds(),
      anexoIds: this.anexos().map((a) => a.id),
    };
    this.salvando.set(true);
    try {
      const e = await this.servico.gravar(this.dados()?.evento?.id ?? null, envio);
      this.form.markAsPristine();
      this.avisos.sucesso('calendario.salvo');
      await this.router.navigate(['/calendario/evento', e.id], {
        queryParams: { data: e.inicio },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
