import { Component, ElementRef, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { Campo } from '../../shared/campo';
import { conferir, TEXTO, validaUsuario } from '../../shared/formularios';
import { ConfirmacaoForte } from '../seguranca/confirmacao-forte';
import { ComSenha } from './modelos';
import { UsuariosService } from './usuarios.service';

/** Acesso de uma TV: não é de ninguém e só abre a tela da recepção. */
@Component({
  imports: [Campo, MatButtonModule, MatDialogModule, ReactiveFormsModule, TranslocoDirective],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>{{ t('usuarios.nova_tv') }}</h2>
      <mat-dialog-content class="pilha">
        <p>{{ t('usuarios.tv_texto') }}</p>
        <cca-campo rotulo="usuarios.tv_nome" [maximo]="60" [controle]="form.controls.nome" />
        <cca-campo
          rotulo="usuarios.tv_usuario"
          ajuda="usuarios.tv_usuario_ajuda"
          [maximo]="30"
          [controle]="form.controls.usuario"
        />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button mat-flat-button>{{ t('usuarios.criar') }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class JanelaTv {
  private readonly ref = inject<MatDialogRef<JanelaTv, ComSenha>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(UsuariosService);
  private readonly forte = inject(ConfirmacaoForte);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nome: ['', TEXTO],
    usuario: ['', [Validators.required, validaUsuario]],
  });

  protected async salvar(): Promise<void> {
    if (!conferir(this.form, this.raiz)) return;
    const d = this.form.getRawValue();
    let r: ComSenha | undefined;
    await this.forte.pedir({
      titulo: 'usuarios.criar_titulo',
      texto: 'usuarios.criar_texto',
      confirmar: 'usuarios.criar',
      dados: { nome: d.nome.trim() },
      enviar: async ({ senha }) => {
        r = await this.servico.criarTv({ ...d, senha });
      },
    });
    if (r) this.ref.close(r);
  }
}
