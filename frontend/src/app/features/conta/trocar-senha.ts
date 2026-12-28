import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { FormSenha } from './form-senha';

/** Parada obrigatória: senha provisória ou vencida. O resto do sistema só abre depois da troca. */
@Component({
  imports: [CabecalhoPagina, FormSenha, MatButtonModule, TranslocoDirective],
  template: `
    <main class="pilha" *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('conta.obrigatoria_titulo')"
        [descricao]="t('conta.obrigatoria_' + motivo)"
      />
      <section class="cartao"><cca-form-senha (trocada)="seguir()" /></section>
      <div class="acoes">
        <button mat-stroked-button type="button" (click)="sair()">{{ t('conta.sair') }}</button>
      </div>
    </main>
  `,
  styles: `
    main {
      box-sizing: border-box;
      width: min(100%, 560px);
      margin: 0 auto;
      padding: 32px 16px;
    }
  `,
})
export class TrocarSenha {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly motivo = this.sessao.atual()?.trocarSenha ?? 'PROVISORIA';

  protected async seguir(): Promise<void> {
    try {
      await this.sessao.atualizar();
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.avisos.erro(e);
    }
  }
  protected async sair(): Promise<void> {
    await this.sessao.sair().catch((e) => this.avisos.erro(e));
  }
}
