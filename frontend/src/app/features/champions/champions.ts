import { Component, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { hojeIso } from '../../shared/formatos';
import { CriterioChampions, trimestreDe } from '../tv/modelos';
import { TvService } from '../tv/tv.service';
import { JanelaCriterio } from './janela-criterio';
import { ListaPontos } from './lista-pontos';
import { SeloPonto } from './selo-ponto';

/** CCA Champions: formas de pontuar, histórico de todas as turmas e classificação. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    ListaPontos,
    MatButtonModule,
    RouterLink,
    SeloPonto,
    TranslocoDirective,
  ],
  templateUrl: './champions.html',
  styles: `
    ul {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li,
    .linha {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
    }
    li {
      padding: 12px 0;
      border-top: 1px solid var(--linha);
    }
    li > :first-child {
      flex: 1 1 240px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    li p {
      margin: 0;
      font-weight: 600;
    }
    .linha {
      justify-content: space-between;
    }
    .como {
      gap: 12px;
      padding: 16px 20px;
    }
    .como ul {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
      gap: 8px 20px;
    }
    .como li {
      gap: 8px 12px;
      padding: 0;
      border: 0;
    }
    .como li > :first-child {
      flex: none;
    }
    .como li > div:nth-child(2) {
      flex: 1 1 150px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .mais {
      justify-self: center;
      align-self: center;
    }
    .posicao {
      min-width: 2ch;
      font-weight: 700;
    }
    .turma {
      display: flex;
      gap: 10px;
    }
  `,
})
export class PaginaChampions {
  private readonly servico = inject(TvService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly sessao = inject(SessaoService);
  protected readonly podeLancar = this.sessao.pode('champions:lancar');
  protected readonly podeEditar = this.sessao.pode('champions:editar');
  protected readonly podeVerPainel = this.sessao.pode('tv:ver');
  protected readonly trimestreDeHoje = trimestreDe(hojeIso());
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({ loader: () => this.servico.semana(hojeIso()) });
  /** Todas as turmas juntas, do mais novo para o mais antigo. */
  protected readonly historico = resource({ loader: () => this.servico.historico('geral') });
  protected readonly aVista = signal(5);

  protected async editarCriterio(c: CriterioChampions | null): Promise<void> {
    const ref = this.janela.open<JanelaCriterio, CriterioChampions | null, CriterioChampions[]>(
      JanelaCriterio,
      { data: c, width: '520px' },
    );
    const criterios = await firstValueFrom(ref.afterClosed());
    if (criterios) this.mostrar(criterios, 'champions.criterio_salvo');
  }
  protected async apagarCriterio(c: CriterioChampions): Promise<void> {
    if (this.ocupado()) return;
    const ok = await this.confirmacao.perguntar({
      titulo: 'champions.remover_titulo',
      texto: 'champions.remover_texto',
      confirmar: 'champions.remover',
      dados: { nome: c.nome },
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.mostrar(await this.servico.apagarCriterio(c.id), 'champions.criterio_removido');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  private mostrar(criterios: CriterioChampions[], aviso: string): void {
    this.pagina.set({ ...this.pagina.value()!, criterios });
    this.historico.reload();
    this.avisos.sucesso(aviso);
  }
}
