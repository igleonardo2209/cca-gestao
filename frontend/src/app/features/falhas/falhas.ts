import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { ambiente } from '../../config/ambiente';
import { MENU } from '../../config/menu';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { CONTADAS } from '../../shared/numeros-situacao';
import { NumerosFalhas } from './numeros-falhas';
import { FalhasService } from './falhas.service';
import { FalhaDoSistema, paraSuporte, ROTA_DA_SOLUCAO } from './modelos';

/** Só do administrador: o que quebrou no sistema, por que e como resolver. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    NumerosFalhas,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.falhas')" [descricao]="t('falhas.descricao')">
        @if (demonstracao) {
          <button mat-stroked-button type="button" (click)="simular()">
            {{ t('falhas.simular') }}
          </button>
        }
      </cca-cabecalho-pagina>
      @if (resumo.hasValue()) {
        <cca-numeros-falhas [resumo]="resumo.value()" [escolhida]="escolhida()" />
      }
      @if (dados.hasValue()) {
        @for (f of mostradas(); track f.id) {
          <section
            class="cartao pilha aberta"
            [class.andamento]="f.andamento"
            [attr.aria-labelledby]="'falha-' + f.id"
          >
            <h2 [id]="'falha-' + f.id">
              {{ t('falhas.' + f.causa + '_titulo') }}
              @if (f.andamento) {
                <cca-etiqueta tom="aviso">{{ t('falhas.total_ANDAMENTO') }}</cca-etiqueta>
              }
              @if (f.voltou) {
                <cca-etiqueta tom="aviso">{{ t('falhas.voltou') }}</cca-etiqueta>
              }
            </h2>
            <p class="suave">
              @if (f.onde) {
                {{ onde(f, t) }} ·
              }
              {{ t(f.vezes === 1 ? 'falhas.uma_vez' : 'falhas.vezes', { n: f.vezes }) }} ·
              {{ t('falhas.ultima', { em: (f.ultima | dataLocal) }) }}
            </p>
            @if (f.andamento; as a) {
              <p>{{ t('falhas.cuidando', { por: a.por, em: (a.em | dataLocal) }) }}</p>
            }
            <div>
              <h3>{{ t('falhas.causa') }}</h3>
              <p>{{ t('falhas.' + f.causa + '_causa') }}</p>
            </div>
            <div class="solucao">
              <h3>{{ t('falhas.solucao') }}</h3>
              <ol>
                @for (n of passos; track n) {
                  <li>{{ t('falhas.' + f.causa + '_passo_' + n) }}</li>
                }
              </ol>
            </div>
            @if (resolvendo() === f.id) {
              <form class="pilha" (submit)="$event.preventDefault(); resolver(f.id)">
                <cca-campo
                  rotulo="falhas.nota"
                  ajuda="falhas.nota_ajuda"
                  [linhas]="2"
                  [maximo]="500"
                  [controle]="nota"
                />
                <div class="acoes">
                  <button mat-flat-button [disabled]="ocupado()">
                    {{ t('falhas.confirmar') }}
                  </button>
                  <button mat-stroked-button type="button" (click)="resolvendo.set(null)">
                    {{ t('acoes.cancelar') }}
                  </button>
                </div>
              </form>
            } @else {
              <div class="acoes">
                @if (rotas[f.causa]; as rota) {
                  <a mat-flat-button [routerLink]="rota">{{ t('falhas.abrir_solucao') }}</a>
                }
                <button mat-flat-button type="button" (click)="abrir(f.id)">
                  {{ t('falhas.resolver') }}
                </button>
                <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="cuidar(f)">
                  {{ t(f.andamento ? 'falhas.devolver' : 'falhas.comecar') }}
                </button>
                <button mat-stroked-button type="button" (click)="copiar(f)">
                  {{ t('falhas.copiar') }}
                </button>
              </div>
            }
            <details>
              <summary>{{ t('falhas.tecnico') }}</summary>
              <pre tabindex="0" [attr.aria-label]="t('falhas.tecnico')">{{ suporte(f) }}</pre>
            </details>
          </section>
        } @empty {
          @if (escolhida() !== 'CONCLUIDA' || !resolvidas().length) {
            <section class="cartao">
              <cca-estado
                tipo="vazio"
                [mensagem]="t(escolhida() ? 'falhas.nenhuma_' + escolhida() : 'falhas.nenhuma')"
              />
            </section>
          }
        }
        @if (resolvidas().length && (!escolhida() || escolhida() === 'CONCLUIDA')) {
          <details class="cartao" [open]="escolhida() === 'CONCLUIDA'">
            <summary>{{ t('falhas.resolvidas', { n: resolvidas().length }) }}</summary>
            <ul class="linhas">
              @for (f of resolvidas(); track f.id) {
                <li>
                  <strong>{{ t('falhas.' + f.causa + '_titulo') }}</strong>
                  @if (f.onde) {
                    <span>{{ onde(f, t) }}</span>
                  }
                  @if (f.resolvida!.nota) {
                    <span>{{ f.resolvida!.nota }}</span>
                  }
                  <span class="suave">{{
                    t('falhas.resolvida_por', {
                      por: f.resolvida!.por,
                      em: (f.resolvida!.em | dataLocal),
                    })
                  }}</span>
                </li>
              }
            </ul>
          </details>
        }
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="dados.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    .aberta {
      border-left: 4px solid var(--erro);
    }
    .andamento {
      border-left-color: var(--laranja);
    }
    h3 {
      margin: 0 0 4px;
      font-size: 1rem;
    }
    .solucao {
      padding: 14px 16px;
      border-radius: 10px;
      background: var(--fundo);
    }
    ol {
      margin: 0;
      padding-left: 1.4em;
    }
    ol > li + li {
      margin-top: 6px;
    }
    summary {
      min-height: 44px;
      align-content: center;
      font-weight: 600;
      cursor: pointer;
    }
    pre {
      max-height: 220px;
      margin: 0;
      padding: 12px;
      overflow: auto;
      border-radius: 8px;
      background: var(--fundo);
      font-size: 0.8125rem;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .linhas li {
      display: block;
      padding: 12px 0;
    }
    .linhas li > * {
      display: block;
    }
  `,
})
export class Falhas {
  private readonly servico = inject(FalhasService);
  private readonly avisos = inject(AvisosService);
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly passos = [1, 2, 3];
  protected readonly rotas = ROTA_DA_SOLUCAO;
  protected readonly suporte = paraSuporte;
  protected readonly dados = resource({ loader: () => this.servico.todas() });
  private readonly todas = computed(() => (this.dados.hasValue() ? this.dados.value() : []));
  protected readonly resumo = resource({ loader: () => this.servico.resumo() });
  readonly situacao = input<string>();
  protected readonly escolhida = computed(
    () => CONTADAS.find((c) => c === this.situacao()) ?? null,
  );
  /** Primeiro as que ninguém pegou. */
  protected readonly mostradas = computed(() => {
    const abertas = this.todas().filter((f) => f.aberta);
    const incidentes = abertas.filter((f) => !f.andamento);
    const andamento = abertas.filter((f) => f.andamento);
    return {
      TODAS: [...incidentes, ...andamento],
      ABERTA: incidentes,
      ANDAMENTO: andamento,
      CONCLUIDA: [],
    }[this.escolhida() ?? 'TODAS'];
  });
  protected readonly resolvidas = computed(() => this.todas().filter((f) => !f.aberta));
  protected readonly resolvendo = signal<number | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly nota = new FormControl('', { nonNullable: true });

  private recarregar(): void {
    this.dados.reload();
    this.resumo.reload();
  }
  /** A pessoa conhece a tela pelo nome do menu, e não pelo endereço. */
  protected onde(f: FalhaDoSistema, t: (chave: string, dados?: object) => string): string {
    if (!f.onde.startsWith('/')) return t('falhas.operacao', { onde: f.onde });
    const item = MENU.flatMap((g) => g.itens).find(
      (i) => f.onde === i.rota || f.onde.startsWith(`${i.rota}/`),
    );
    return t('falhas.tela', { onde: item ? t(`modulos.${item.id}`) : f.onde });
  }
  protected abrir(id: number): void {
    this.nota.reset();
    this.resolvendo.set(id);
  }
  protected resolver(id: number): Promise<void> {
    return this.gravar('falhas.resolvida', async () => {
      await this.servico.resolver(id, this.nota.value);
      this.resolvendo.set(null);
    });
  }
  protected cuidar(f: FalhaDoSistema): Promise<void> {
    return this.gravar(f.andamento ? 'falhas.devolvida' : 'falhas.comecada', () =>
      this.servico.cuidar(f.id, !f.andamento),
    );
  }
  private async gravar(pronto: string, fazer: () => Promise<unknown>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await fazer();
      this.avisos.sucesso(pronto);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      // Também quando outra pessoa já tinha resolvido.
      this.recarregar();
      this.ocupado.set(false);
    }
  }
  protected async copiar(f: FalhaDoSistema): Promise<void> {
    try {
      await navigator.clipboard.writeText(paraSuporte(f));
      this.avisos.sucesso('falhas.copiado');
    } catch {
      this.avisos.sucesso('falhas.nao_copiou');
    }
  }
  /** Só na demonstração: quebra de verdade, para a escola ver o aviso e a página. */
  protected simular(): void {
    setTimeout(() => this.recarregar(), 500);
    void Promise.reject(new TypeError('simulada'));
  }
}
