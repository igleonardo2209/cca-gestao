import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { ClubeService } from './clube.service';
import { DadosJanelaEncontro, JanelaEncontro } from './janela-encontro';
import { Encontro, PainelClube } from './modelos';

const PAGINA = 20;

/** Os encontros do Conversation Club: os que vêm e os que já aconteceram. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    NgTemplateOutlet,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.clube')" [descricao]="t('clube.descricao')">
        @if (dados()?.podeMarcar) {
          <button mat-flat-button type="button" (click)="editar(null)">
            {{ t('clube.novo') }}
          </button>
        }
      </cca-cabecalho-pagina>
      @if (dados(); as d) {
        @if (d.proximos.length) {
          <section class="cartao pilha" aria-labelledby="titulo-proximos">
            <h2 id="titulo-proximos">{{ t('clube.proximos') }}</h2>
            <ng-container
              [ngTemplateOutlet]="lista"
              [ngTemplateOutletContext]="{ $implicit: d.proximos }"
            />
          </section>
        }
        <section class="cartao pilha" aria-labelledby="titulo-passados">
          <h2 id="titulo-passados">{{ t('clube.passados') }}</h2>
          @if (d.passados.length) {
            <ng-container
              [ngTemplateOutlet]="lista"
              [ngTemplateOutletContext]="{ $implicit: d.passados.slice(0, limite()) }"
            />
            @if (d.passados.length > limite()) {
              <div>
                <button mat-stroked-button type="button" (click)="limite.set(limite() + pagina)">
                  {{ t('reposicoes.mais') }}
                </button>
              </div>
            }
          } @else {
            <cca-estado tipo="vazio" [mensagem]="t('clube.nenhum')" />
          }
        </section>
      } @else if (painel.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="painel.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }

      <ng-template #lista let-encontros>
        <ul class="itens">
          @for (e of encontros; track e.id) {
            @let nome = (e.tema || t('modulos.clube')) + ', ' + (e.data | dataLocal);
            <li>
              <div>
                <strong>{{ e.tema || t('modulos.clube') }}</strong>
                <span class="suave"
                  >{{ e.data | dataLocal }}, {{ e.inicio }}–{{ e.fim }} · {{ e.idioma }} ·
                  {{ e.professor }}</span
                >
              </div>
              <span class="acoes">
                @if (e.registrado) {
                  <cca-etiqueta tom="sucesso">{{
                    t(e.presentes === 1 ? 'clube.um_presente' : 'clube.n_presentes', {
                      n: e.presentes,
                    })
                  }}</cca-etiqueta>
                } @else if (e.podeRegistrar) {
                  <cca-etiqueta tom="aviso">{{ t('clube.falta_presenca') }}</cca-etiqueta>
                }
                <a
                  mat-stroked-button
                  [routerLink]="['/conversation-club', e.id]"
                  [attr.aria-label]="
                    t(e.podeRegistrar ? 'clube.marcar_presenca' : 'clube.ver') + ': ' + nome
                  "
                  >{{ t(e.podeRegistrar ? 'clube.marcar_presenca' : 'clube.ver') }}</a
                >
                @if (e.podeMudar) {
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="editar(e)"
                    [attr.aria-label]="t('tv.editar') + ': ' + nome"
                  >
                    {{ t('tv.editar') }}
                  </button>
                  <button
                    mat-button
                    type="button"
                    [disabled]="ocupado()"
                    (click)="apagar(e)"
                    [attr.aria-label]="t('clube.apagar') + ': ' + nome"
                  >
                    {{ t('clube.apagar') }}
                  </button>
                }
              </span>
            </li>
          }
        </ul>
      </ng-template>
    </ng-container>
  `,
})
export class PaginaClube {
  private readonly servico = inject(ClubeService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  protected readonly pagina = PAGINA;
  protected readonly limite = signal(PAGINA);
  protected readonly ocupado = signal(false);
  protected readonly painel = resource({ loader: () => this.servico.listar() });
  protected readonly dados = computed(() =>
    this.painel.hasValue() ? this.painel.value() : undefined,
  );

  protected async editar(atual: Encontro | null): Promise<void> {
    const { professores, proximos, passados } = this.dados()!;
    const ref = this.janela.open<JanelaEncontro, DadosJanelaEncontro, PainelClube>(JanelaEncontro, {
      data: {
        atual,
        // O clube costuma repetir horário e professor.
        anterior: passados[0] ?? proximos[0] ?? null,
        professores:
          !atual || professores.some((p) => p.id === atual.professorId)
            ? professores
            : [
                ...professores,
                { id: atual.professorId, nome: atual.professor, idiomas: [atual.idioma] },
              ],
      },
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
    });
    const novo = await firstValueFrom(ref.afterClosed());
    if (novo) this.atualizar(novo, 'clube.salvo');
  }

  protected async apagar(e: Encontro): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'clube.apagar_titulo',
      texto: e.registrado ? 'clube.apagar_com_pontos' : 'clube.apagar_texto',
      confirmar: 'clube.apagar',
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.atualizar(await this.servico.apagar(e.id), 'clube.apagado');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }
  private atualizar(p: PainelClube, aviso: string): void {
    this.painel.set(p);
    this.avisos.sucesso(aviso);
  }
}
