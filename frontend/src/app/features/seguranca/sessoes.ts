import { Component, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { ListaSessoes } from './lista-sessoes';
import { SessaoAberta } from './modelos';
import { SegurancaService } from './seguranca.service';

@Component({
  imports: [CabecalhoPagina, Estado, ListaSessoes, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('seguranca.sessoes')"
        [descricao]="t('seguranca.sessoes_texto')"
      >
        <a mat-stroked-button routerLink="/seguranca">{{ t('seguranca.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.hasValue()) {
        <section class="cartao">
          <cca-lista-sessoes
            [sessoes]="lista.value()"
            [comNome]="true"
            [ocupado]="ocupado()"
            (encerrar)="encerrar($event)"
          />
        </section>
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class Sessoes {
  private readonly servico = inject(SegurancaService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly ocupado = signal(false);
  protected readonly lista = resource({ loader: () => this.servico.sessoes() });

  protected async encerrar(s: SessaoAberta): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'seguranca.encerrar_titulo',
      texto: 'seguranca.encerrar_texto',
      confirmar: 'seguranca.encerrar',
      dados: { nome: s.nome, aparelho: s.aparelho },
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.lista.set(await this.servico.encerrar(s.id));
      this.avisos.sucesso('seguranca.encerrada');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
