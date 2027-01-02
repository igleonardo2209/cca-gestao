import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { Anexos } from '../../shared/anexos';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { ComunicadosService } from './comunicados.service';
import { ComunicadoResumo, naFila, TOM_PRIORIDADE } from './modelos';

@Component({
  imports: [
    Anexos,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (comunicado(); as c) {
        <cca-cabecalho-pagina
          [titulo]="c.titulo"
          [descricao]="(c.publicacao | dataLocal) + ' · ' + c.por"
        >
          <a mat-stroked-button routerLink="/comunicados">{{ t('comunicados.voltar') }}</a>
          @if (podeEditar) {
            <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="excluir()">
              {{ t('comunicados.excluir') }}
            </button>
            <a mat-flat-button routerLink="editar">{{ t('calendario.editar') }}</a>
          }
        </cca-cabecalho-pagina>
        <article class="cartao pilha">
          @if (c.agendado || c.prioridade !== 'NORMAL') {
            <div class="situacao">
              @if (c.prioridade !== 'NORMAL') {
                <cca-etiqueta [tom]="tons[c.prioridade]">{{
                  t('comunicados.' + c.prioridade)
                }}</cca-etiqueta>
              }
              @if (c.agendado) {
                <cca-etiqueta>{{ t('comunicados.agendado') }}</cca-etiqueta>
              }
            </div>
          }
          <p class="conteudo">{{ c.conteudo }}</p>
          @if (c.anexos.length) {
            <h2>{{ t('anexos.titulo') }}</h2>
            <cca-anexos [anexos]="c.anexos" />
          }
          @if (c.edicao; as e) {
            <p class="suave">
              {{ t('comunicados.editado', { nome: e.por }) }} {{ e.em | dataLocal }}
            </p>
          }
        </article>
        @if (!c.agendado && !c.meu) {
          <section class="cartao confirmar">
            @if (c.lidoEm) {
              <p>
                <cca-etiqueta tom="sucesso">{{ t('comunicados.lido') }}</cca-etiqueta>
                {{ t('comunicados.voce_confirmou') }} {{ c.lidoEm | dataLocal }}
              </p>
            }
            @if (!c.lidoEm || c.mudou) {
              <p>{{ t(c.lidoEm ? 'comunicados.mudou' : 'comunicados.confirmar_ajuda') }}</p>
              <button mat-flat-button type="button" [disabled]="ocupado()" (click)="confirmar()">
                {{ t('comunicados.confirmar') }}
              </button>
            }
            @if (proximo(); as p) {
              <a mat-flat-button [routerLink]="['/comunicados', p.id]">{{
                t('comunicados.proximo', { titulo: p.titulo })
              }}</a>
            }
          </section>
        }
        @if (c.leituras; as l) {
          <section class="cartao pilha">
            <div class="topo">
              <h2>{{ t('comunicados.leituras') }}</h2>
              <span>{{ t('comunicados.leituras_n', { n: lidas(), total: l.length }) }}</span>
            </div>
            <ul class="itens">
              @for (x of l; track $index) {
                <li>
                  <span
                    ><strong>{{ x.nome }}</strong>
                    <span class="suave">{{ t('cargos.' + x.cargo) }}</span></span
                  >
                  @if (x.em) {
                    <span class="situacao">
                      <span>{{ x.em | dataLocal }}</span>
                      <cca-etiqueta [tom]="x.versaoAnterior ? 'aviso' : 'sucesso'">{{
                        t(x.versaoAnterior ? 'comunicados.versao_anterior' : 'comunicados.lido')
                      }}</cca-etiqueta>
                    </span>
                  } @else {
                    <cca-etiqueta>{{ t('comunicados.nao_lido') }}</cca-etiqueta>
                  }
                </li>
              }
            </ul>
          </section>
        }
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </ng-container>
  `,
  styles: `
    .conteudo {
      max-width: 75ch;
      font-size: 1.0625rem;
      line-height: 1.6;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    .confirmar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 24px;
      align-items: center;
      justify-content: space-between;
    }
    .confirmar a {
      height: auto;
      min-height: 40px;
      padding-block: 8px;
    }
    .confirmar p {
      margin: 0;
    }
  `,
})
export class PaginaComunicado {
  private readonly servico = inject(ComunicadosService);
  private readonly notificacoes = inject(NotificacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  protected readonly podeEditar = inject(SessaoService).pode('comunicados:editar');
  protected readonly tons = TOM_PRIORIDADE;
  readonly id = input.required<string>();
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly comunicado = linkedSignal(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  /** Depois de confirmar, o que ainda falta ler. */
  protected readonly proximo = linkedSignal<string, ComunicadoResumo | undefined>({
    source: this.id,
    computation: () => undefined,
  });
  protected readonly lidas = computed(
    () => this.comunicado()?.leituras?.filter((l) => l.em).length ?? 0,
  );

  protected confirmar(): Promise<void> {
    return this.executar(async () => {
      this.comunicado.set(await this.servico.confirmar(Number(this.id())));
      this.avisos.sucesso('comunicados.confirmado');
      void this.notificacoes.atualizar();
      const aberto = this.id();
      const outros = await this.servico.listar().catch(() => []);
      if (aberto === this.id()) this.proximo.set(naFila(outros)[0]);
    });
  }
  protected async excluir(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'comunicados.excluir_titulo',
      texto: 'comunicados.excluir_texto',
      confirmar: 'comunicados.excluir',
      dados: { titulo: this.comunicado()!.titulo },
    });
    if (!sim) return;
    await this.executar(async () => {
      await this.servico.excluir(Number(this.id()));
      this.avisos.sucesso('comunicados.excluido');
      await this.router.navigate(['/comunicados']);
    });
  }
  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await acao();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
