import { Component, computed, inject, resource, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiAccountLock,
  mdiChevronRight,
  mdiDatabaseLock,
  mdiCellphoneLink,
  mdiHistory,
  mdiLoginVariant,
  mdiFormTextboxPassword,
} from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { DataLocalPipe } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SegurancaService } from './seguranca.service';

/** Ponto de partida da direção: alertas a tratar, números e as consultas. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Estado,
    Icone,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('modulos.seguranca')"
        [descricao]="t('seguranca.descricao')"
      />
      @if (painel.hasValue()) {
        @let p = painel.value();
        <section class="cartao pilha">
          <h2>{{ t('seguranca.alertas') }}</h2>
          <ul class="linhas alertas">
            @for (a of abertos(); track a.id) {
              <li class="aberto">
                <div class="texto">
                  <strong>{{ t('seguranca.A_' + a.tipo, a.dados) }}</strong>
                  <span class="suave">{{ a.em | dataLocal }}</span>
                </div>
                <div class="acoes">
                  @if (a.rota) {
                    <a mat-stroked-button [routerLink]="a.rota">{{ t('seguranca.abrir') }}</a>
                  }
                  @if (tratando() !== a.id) {
                    <button mat-flat-button type="button" (click)="abrir(a.id)">
                      {{ t('seguranca.tratar') }}
                    </button>
                  }
                </div>
                @if (tratando() === a.id) {
                  <form class="pilha" (submit)="$event.preventDefault(); tratar(a.id)">
                    <cca-campo
                      rotulo="seguranca.conclusao"
                      [linhas]="3"
                      [maximo]="500"
                      [controle]="conclusao"
                    />
                    <div class="acoes">
                      <button mat-flat-button [disabled]="ocupado()">
                        {{ t('seguranca.concluir') }}
                      </button>
                      <button mat-stroked-button type="button" (click)="tratando.set(null)">
                        {{ t('acoes.cancelar') }}
                      </button>
                    </div>
                  </form>
                }
              </li>
            } @empty {
              <li class="suave">{{ t('seguranca.sem_alertas') }}</li>
            }
          </ul>
          @if (tratados().length) {
            <details>
              <summary>{{ t('seguranca.tratados') }} ({{ tratados().length }})</summary>
              <ul class="linhas alertas">
                @for (a of tratados(); track a.id) {
                  <li>
                    <div class="texto">
                      <strong>{{ t('seguranca.A_' + a.tipo, a.dados) }}</strong>
                      <span>{{ a.tratado!.conclusao }}</span>
                      <span class="suave">{{
                        t('seguranca.tratado_por', {
                          por: a.tratado!.por,
                          em: (a.tratado!.em | dataLocal),
                        })
                      }}</span>
                    </div>
                  </li>
                }
              </ul>
            </details>
          }
        </section>

        <section class="cartao">
          <dl class="dados numeros">
            <div>
              <dt>{{ t('seguranca.usuarios') }}</dt>
              <dd>{{ p.usuarios }}</dd>
            </div>
            <div>
              <dt>{{ t('seguranca.com_dois_fatores') }}</dt>
              <dd>{{ p.comDoisFatores }}</dd>
            </div>
            <div>
              <dt>{{ t('seguranca.bloqueadas') }}</dt>
              <dd>{{ p.bloqueadas }}</dd>
            </div>
            <div>
              <dt>{{ t('seguranca.sessoes_abertas') }}</dt>
              <dd>{{ p.sessoes }}</dd>
            </div>
          </dl>
        </section>

        <section class="cartao pilha">
          <h2>{{ t('seguranca.consultar') }}</h2>
          <ul class="linhas quadros">
            @for (i of itens; track i.id) {
              <li>
                <a [routerLink]="i.rota">
                  <cca-icone [desenho]="i.icone" />
                  <span class="texto"
                    ><strong>{{ t('seguranca.' + i.id) }}</strong
                    ><span class="suave">{{ t('seguranca.' + i.id + '_texto') }}</span></span
                  >
                  <cca-icone [desenho]="seta" />
                </a>
              </li>
            }
          </ul>
        </section>
      } @else if (painel.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="painel.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    .alertas > li {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      padding: 12px 0;
    }
    .alertas .texto {
      flex: 1 1 260px;
    }
    .alertas .texto > * {
      display: block;
    }
    .aberto {
      padding-left: 14px !important;
      border-left: 4px solid var(--erro);
    }
    form {
      flex-basis: 100%;
    }
    summary {
      min-height: 44px;
      align-content: center;
      font-weight: 600;
      cursor: pointer;
    }
    .numeros {
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    }
    .numeros dd {
      font-size: 1.5rem;
      font-weight: 700;
    }
    .quadros {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    }
    .quadros a {
      height: 100%;
      box-sizing: border-box;
    }
  `,
})
export class Seguranca {
  private readonly servico = inject(SegurancaService);
  private readonly avisos = inject(AvisosService);
  protected readonly seta = mdiChevronRight;
  protected readonly itens = [
    { id: 'auditoria', rota: 'auditoria', icone: mdiHistory },
    { id: 'acessos', rota: 'acessos', icone: mdiLoginVariant },
    { id: 'sessoes', rota: 'sessoes', icone: mdiCellphoneLink },
    { id: 'backups', rota: 'backups', icone: mdiDatabaseLock },
    { id: 'lgpd', rota: 'lgpd', icone: mdiAccountLock },
    { id: 'senhas', rota: '/configuracoes/seguranca', icone: mdiFormTextboxPassword },
  ];
  protected readonly painel = resource({ loader: () => this.servico.painel() });
  private readonly alertas = computed(() =>
    this.painel.hasValue() ? this.painel.value().alertas : [],
  );
  protected readonly abertos = computed(() => this.alertas().filter((a) => !a.tratado));
  protected readonly tratados = computed(() => this.alertas().filter((a) => a.tratado));
  protected readonly tratando = signal<number | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly conclusao = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)],
  });

  protected abrir(id: number): void {
    this.conclusao.reset();
    this.tratando.set(id);
  }
  protected async tratar(id: number): Promise<void> {
    this.conclusao.markAsTouched();
    if (this.conclusao.invalid || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.tratar(id, this.conclusao.value);
      this.tratando.set(null);
      this.painel.reload();
      this.avisos.sucesso('seguranca.alerta_tratado');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
