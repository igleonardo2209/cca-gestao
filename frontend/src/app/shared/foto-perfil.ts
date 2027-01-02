import { Component, inject, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../core/avisos.service';
import { ErroApi } from '../core/erros';
import { SessaoService } from '../core/sessao.service';
import { Avatar } from './avatar';
import { ConfirmacaoService } from './confirmacao';
import { DonoFoto, FotosService } from './fotos.service';
import { ACEITA_IMAGEM, abrirImagem } from './imagem';
import { JanelaFoto } from './janela-foto';

/** Foto grande da ficha. Com `editavel`, também adiciona, troca e remove. */
@Component({
  selector: 'cca-foto-perfil',
  imports: [Avatar, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-avatar [nome]="nome()" [dono]="dono()" [id]="id()" [foto]="foto()" [lado]="104" />
      @if (editavel()) {
        <div class="acoes">
          <input
            #arquivo
            hidden
            type="file"
            [accept]="aceita"
            [attr.aria-label]="t('fotos.adicionar')"
            (change)="escolher(arquivo)"
          />
          <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="arquivo.click()">
            {{ t(foto() ? 'fotos.trocar' : 'fotos.adicionar') }}
          </button>
          @if (foto()) {
            <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="remover()">
              {{ t('fotos.remover') }}
            </button>
          }
        </div>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      align-items: center;
    }
  `,
})
export class FotoPerfil {
  private readonly servico = inject(FotosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly sessao = inject(SessaoService);
  readonly nome = input.required<string>();
  readonly dono = input.required<DonoFoto>();
  readonly id = input.required<number>();
  readonly foto = model.required<number>();
  readonly editavel = input(false);
  protected readonly aceita = ACEITA_IMAGEM;
  protected readonly ocupado = signal(false);

  protected async escolher(campo: HTMLInputElement): Promise<void> {
    const arquivo = campo.files?.[0];
    // Sem limpar, escolher o mesmo arquivo de novo não avisaria.
    campo.value = '';
    if (!arquivo) return;
    let original: HTMLCanvasElement;
    try {
      original = await abrirImagem(arquivo, 1600, 1600);
    } catch {
      this.avisos.erro(new ErroApi({ status: 400, codigo: 'foto_invalida' }));
      return;
    }
    const ref = this.janela.open<JanelaFoto, HTMLCanvasElement, string>(JanelaFoto, {
      data: original,
      width: '420px',
      maxWidth: '95vw',
    });
    const imagem = await firstValueFrom(ref.afterClosed());
    if (imagem)
      await this.executar(() => this.servico.gravar(this.dono(), this.id(), imagem), 'fotos.salva');
  }
  protected async remover(): Promise<void> {
    const confirmou = await this.confirmacao.perguntar({
      titulo: 'fotos.remover_titulo',
      texto: 'fotos.remover_texto',
      confirmar: 'fotos.remover',
      dados: { nome: this.nome() },
    });
    if (confirmou)
      await this.executar(() => this.servico.remover(this.dono(), this.id()), 'fotos.removida');
  }
  private async executar(acao: () => Promise<{ foto: number }>, aviso: string): Promise<void> {
    this.ocupado.set(true);
    try {
      this.foto.set((await acao()).foto);
      this.avisos.sucesso(aviso);
      // A foto de quem está usando o sistema também aparece no topo.
      if (this.dono() === 'equipe' && this.id() === this.sessao.atual()?.colaboradorId)
        await this.sessao.atualizar();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
