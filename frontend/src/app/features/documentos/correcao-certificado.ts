import { Component, computed, effect, input, output, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { map } from 'rxjs';
import { Campo } from '../../shared/campo';
import { dataValida, hojeIso } from '../../shared/formatos';
import { Certificado, Correcao, nomeDoNivel } from './modelos';

const texto = (...v: ReturnType<typeof Validators.maxLength>[]) =>
  new FormControl('', { nonNullable: true, validators: v });
const OBRIGATORIO = [Validators.required, Validators.pattern(/\S/)];

/** Os campos que a direção pode mudar no certificado. Já vêm preenchidos (D132). */
@Component({
  selector: 'cca-correcao-certificado',
  imports: [Campo, MatButtonModule, TranslocoDirective],
  template: `
    <fieldset class="limpo pilha" *transloco="let t">
      <legend>{{ t('documentos.corrigir') }}</legend>
      <p class="suave">{{ t('documentos.corrigir_ajuda') }}</p>
      <div class="grade">
        <cca-campo rotulo="documentos.c_aluno" [controle]="c.aluno" />
        <cca-campo rotulo="documentos.c_livro" [controle]="c.livro" [maximo]="80" />
        <cca-campo rotulo="documentos.c_nivel" [controle]="c.nivel" [maximo]="10" />
        <cca-campo rotulo="documentos.c_nivel_nome" [controle]="c.nivelNome" [maximo]="40" />
        <cca-campo rotulo="documentos.c_horas" tipo="number" [controle]="c.horas" />
        <cca-campo rotulo="documentos.c_data" tipo="date" [controle]="c.em" />
      </div>
      @if (mudou()) {
        <div class="acoes">
          <button mat-stroked-button type="button" (click)="preencher(certificado())">
            {{ t('documentos.voltar_automatico') }}
          </button>
        </div>
      }
    </fieldset>
  `,
})
export class CorrecaoCertificado {
  /** Como o sistema preencheu. */
  readonly certificado = input.required<Certificado>();
  /** `null` quando está tudo como veio; `undefined` quando falta algum dado. */
  readonly correcao = output<Correcao | null | undefined>();

  protected readonly form = new FormGroup({
    aluno: texto(...OBRIGATORIO, Validators.maxLength(120)),
    livro: texto(...OBRIGATORIO, Validators.maxLength(80)),
    nivel: texto(Validators.maxLength(10)),
    nivelNome: texto(Validators.maxLength(40)),
    horas: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(2000),
      Validators.pattern(/^\d+$/),
    ]),
    em: texto(Validators.required, ({ value }) =>
      dataValida(value) && value <= hojeIso() ? null : { data: true },
    ),
  });
  protected readonly c = this.form.controls;
  private readonly digitado = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly mudou = computed(() => {
    const v = this.digitado();
    const a = this.automatico();
    return (Object.keys(a) as (keyof typeof a)[]).some(
      (k) => String(v[k] ?? '').trim() !== String(a[k] ?? ''),
    );
  });
  private readonly automatico = computed(() => {
    const { aluno, livro, nivel, nivelNome, horas, em } = this.certificado();
    return { aluno, livro, nivel: nivel ?? '', nivelNome: nivelNome ?? '', horas, em };
  });

  constructor() {
    effect(() => {
      const c = this.certificado();
      untracked(() => this.preencher(c));
    });
    effect(() => {
      const v = this.digitado();
      const mudou = this.mudou();
      const horas = Number(v.horas);
      this.correcao.emit(this.form.invalid ? undefined : mudou ? { ...v, horas } : null);
    });
    // Trocar o nível já troca o nome dele, que ainda pode ser mudado à mão.
    this.c.nivel.valueChanges.subscribe((n) => {
      const nome = nomeDoNivel(n, this.certificado().idioma);
      if (nome || !n.trim()) this.c.nivelNome.setValue(nome ?? '');
    });
  }
  protected preencher(_: Certificado): void {
    const a = this.automatico();
    this.c.nivel.setValue(a.nivel);
    this.form.reset(a);
  }
}
