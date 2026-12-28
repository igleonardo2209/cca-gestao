import { Component, ElementRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { validaData } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { AnoLetivoService } from './ano-letivo.service';
import { AnoLetivo, Fechamento } from './modelos';

const COMUNS = [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective];

@Component({
  imports: COMUNS,
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('fechamento.reabrir_titulo') }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t(d.confirmada ? 'fechamento.reabrir_confirmada' : 'fechamento.reabrir_texto') }}</p>
        <cca-campo
          rotulo="ausencias.motivo"
          [linhas]="2"
          [maximo]="200"
          [controle]="form.controls.motivo"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando()">{{ t('fechamento.reabrir') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaMotivo {
  protected readonly d = inject<{ turmaId: string; confirmada: boolean }>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaMotivo, Fechamento>>(MatDialogRef);
  private readonly servico = inject(AnoLetivoService);
  private readonly avisos = inject(AvisosService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly salvando = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({ motivo: ['', TEXTO] });

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    this.salvando.set(true);
    try {
      this.ref.close(await this.servico.reabrir(this.d.turmaId, this.form.getRawValue().motivo));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }
}

/** Cadastro ou mudança das datas de um ano letivo. */
@Component({
  imports: COMUNS,
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>
        {{ d.novo ? t('anos.novo') : t('anos.editar_titulo', { ano: d.ano }) }}
      </h2>
      <mat-dialog-content class="pilha">
        @if (d.novo) {
          <cca-campo rotulo="turmas.ano" [maximo]="4" [controle]="form.controls.ano" />
        }
        <cca-campo rotulo="anos.inicio" tipo="date" [controle]="form.controls.inicio" />
        <cca-campo rotulo="anos.fim" tipo="date" [controle]="form.controls.fim" />
        <p class="suave">{{ t('anos.ajuda') }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button [disabled]="salvando()">{{ t('anos.salvar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaAno {
  protected readonly d = inject<AnoLetivo & { novo: boolean }>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaAno, AnoLetivo>>(MatDialogRef);
  private readonly servico = inject(AnoLetivoService);
  private readonly avisos = inject(AvisosService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly salvando = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      ano: [String(this.d.ano), [Validators.required, Validators.pattern(/^20\d\d$/)]],
      inicio: [this.d.inicio],
      fim: [this.d.fim],
    },
    {
      validators: (g) => {
        const [ano, inicio, fim] = ['ano', 'inicio', 'fim'].map((c) => g.get(c)!);
        const erro = (c: typeof inicio) =>
          Validators.required(c) ??
          validaData(c) ??
          (c.value.slice(0, 4) !== ano.value ? { fora_do_ano: true } : null);
        inicio.setErrors(erro(inicio));
        fim.setErrors(erro(fim) ?? (fim.value <= inicio.value ? { ordem: true } : null));
        return null;
      },
    },
  );

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form, this.raiz)) return;
    const { ano, inicio, fim } = this.form.getRawValue();
    const envio = { ano: Number(ano), inicio, fim };
    this.salvando.set(true);
    try {
      this.ref.close(await (this.d.novo ? this.servico.criar(envio) : this.servico.gravar(envio)));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }
}
