import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso, idade, validaPassado } from '../../shared/formatos';
import { conferir } from '../../shared/formularios';
import { PrivacidadeService } from '../seguranca/privacidade.service';
import { Aluno } from './modelos';

/** Quem autorizou o uso da foto do aluno, e a retirada. */
@Component({
  selector: 'cca-autorizacao-imagem',
  imports: [
    Campo,
    DataLocalPipe,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>
        {{ t('privacidade.imagem') }}
        <cca-etiqueta [tom]="valida() ? 'sucesso' : aluno().foto ? 'erro' : 'neutro'">{{
          t(
            valida()
              ? 'privacidade.imagem_sim'
              : aluno().imagem
                ? 'privacidade.imagem_retirada'
                : 'privacidade.imagem_nao'
          )
        }}</cca-etiqueta>
      </h2>
      @if (aluno().imagem; as i) {
        <p>
          {{ t('privacidade.imagem_por', { nome: i.por, data: (i.data | dataLocal) }) }}
          @if (i.revogadaEm) {
            {{ t('privacidade.imagem_revogada', { data: (i.revogadaEm | dataLocal) }) }}
          }
        </p>
      }
      @if (valida()) {
        <div>
          <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="retirar()">
            {{ t('privacidade.retirar') }}
          </button>
        </div>
      } @else if (aberto()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>{{ t('privacidade.quem_autoriza') }}</mat-label>
            <select matNativeControl formControlName="quem">
              <option value=""></option>
              @if (maior()) {
                <option value="aluno">{{ aluno().nome }}</option>
              }
              @for (r of aluno().responsaveis; track r.responsavelId) {
                <option [value]="r.responsavelId">{{ r.nome }}</option>
              }
            </select>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
          <cca-campo rotulo="privacidade.assinada_em" tipo="date" [controle]="form.controls.data" />
          <p class="suave">{{ t('privacidade.imagem_guarde') }}</p>
          <div class="acoes">
            <button mat-flat-button [disabled]="ocupado()">
              {{ t('privacidade.registrar_autorizacao') }}
            </button>
            <button mat-stroked-button type="button" (click)="aberto.set(false)">
              {{ t('acoes.cancelar') }}
            </button>
          </div>
        </form>
      } @else {
        <div>
          <button mat-stroked-button type="button" (click)="abrir()">
            {{ t('privacidade.registrar_autorizacao') }}
          </button>
        </div>
      }
    </section>
  `,
  styles: `
    h2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }
    form {
      max-width: 440px;
    }
  `,
})
export class AutorizacaoDeImagem {
  private readonly servico = inject(PrivacidadeService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly aluno = input.required<Aluno>();
  readonly mudou = output<void>();
  protected readonly aberto = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly valida = computed(() => {
    const i = this.aluno().imagem;
    return !!i && !i.revogadaEm;
  });
  protected readonly maior = computed(() => idade(this.aluno().nascimento) >= 18);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    quem: ['', Validators.required],
    data: ['', [Validators.required, validaPassado]],
  });

  protected abrir(): void {
    this.form.reset({ quem: '', data: hojeIso() });
    this.aberto.set(true);
  }
  protected async salvar(): Promise<void> {
    if (!conferir(this.form)) return;
    const { quem, data } = this.form.getRawValue();
    await this.executar('privacidade.imagem_salva', () =>
      this.servico.autorizarImagem(this.aluno().id, {
        responsavelId: quem === 'aluno' ? null : Number(quem),
        data,
      }),
    );
  }
  protected async retirar(): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'privacidade.retirar_titulo',
      texto: 'privacidade.retirar_texto',
      confirmar: 'privacidade.retirar',
      dados: { nome: this.aluno().nome },
    });
    if (ok)
      await this.executar('privacidade.imagem_retirou', () =>
        this.servico.retirarImagem(this.aluno().id),
      );
  }
  private async executar(aviso: string, acao: () => Promise<unknown>): Promise<void> {
    this.ocupado.set(true);
    try {
      await acao();
      this.aberto.set(false);
      this.mudou.emit();
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
