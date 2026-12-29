import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { ACOES_AUDITADAS, RegistroAuditoria, TOM_ACAO } from './modelos';
import { SegurancaService } from './seguranca.service';
import { ValorAuditadoPipe } from './valor-auditado';

/** Só leitura: não existe botão nem rota que altere um registro. */
@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
    ValorAuditadoPipe,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('seguranca.auditoria')"
        [descricao]="t('auditoria.privacidade')"
      >
        <a mat-stroked-button routerLink="/seguranca">{{ t('seguranca.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.hasValue()) {
        <div class="filtros">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('auditoria.acao') }}</mat-label>
            <select matNativeControl #a (change)="acao.set(a.value)">
              <option value="">{{ t('auditoria.todas') }}</option>
              @for (x of acoes; track x) {
                <option [value]="x">{{ t('auditoria.' + x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('auditoria.modulo') }}</mat-label>
            <select matNativeControl #m (change)="modulo.set(m.value)">
              <option value="">{{ t('auditoria.todos') }}</option>
              @for (x of modulos(); track x) {
                <option [value]="x">{{ nomeModulo(x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('auditoria.de') }}</mat-label>
            <input
              matInput
              type="date"
              #d
              [class.data-vazia]="!d.value"
              (change)="de.set(d.value)"
            />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('auditoria.ate') }}</mat-label>
            <input
              matInput
              type="date"
              #f
              [class.data-vazia]="!f.value"
              (change)="ate.set(f.value)"
            />
          </mat-form-field>
        </div>
        <cca-tabela [colunas]="colunas" [linhas]="linhas()" [titulo]="t('seguranca.auditoria')">
          <ng-template ccaCelula="em" let-x>{{ x.em | dataLocal }}</ng-template>
          <ng-template ccaCelula="por" let-x
            ><strong>{{ x.por }}</strong
            ><small class="suave">{{ x.aparelho }}</small></ng-template
          >
          <ng-template ccaCelula="acao" let-x
            ><cca-etiqueta [tom]="tom(x)">{{ t('auditoria.' + x.acao) }}</cca-etiqueta></ng-template
          >
          <ng-template ccaCelula="registro" let-x>
            <small class="suave">{{ nomeModulo(x.modulo) }}</small>
            @if (x.rota) {
              <a class="ir" [routerLink]="x.rota">{{ nomeRegistro(x) }}</a>
            } @else {
              <span>{{ nomeRegistro(x) }}</span>
            }
          </ng-template>
          <ng-template ccaCelula="mudancas" let-x>
            @if (x.campos.length) {
              <ul>
                @for (c of x.campos; track c.campo) {
                  <li>
                    <strong>{{ t('auditoria.c_' + c.campo) }}:</strong>
                    {{
                      c.oculto
                        ? t('auditoria.oculto')
                        : t('historico.de_para', {
                            de: (c.de | valorAuditado),
                            para: (c.para | valorAuditado),
                          })
                    }}
                  </li>
                }
              </ul>
            } @else {
              –
            }
          </ng-template>
        </cca-tabela>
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
  styles: `
    small {
      display: block;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      overflow-wrap: anywhere;
    }
  `,
})
export class Auditoria {
  private readonly servico = inject(SegurancaService);
  private readonly t = inject(TranslocoService);
  protected readonly acoes = ACOES_AUDITADAS;
  protected readonly tom = (x: RegistroAuditoria) => TOM_ACAO[x.acao];
  protected readonly lista = resource({ loader: () => this.servico.auditoria() });

  protected readonly acao = signal('');
  protected readonly modulo = signal('');
  protected readonly de = signal('');
  protected readonly ate = signal('');
  private readonly todos = computed(() => (this.lista.hasValue() ? this.lista.value() : []));
  protected readonly modulos = computed(() => [...new Set(this.todos().map((x) => x.modulo))]);
  protected readonly linhas = computed(() =>
    this.todos().filter((x) => {
      const dia = hojeIso(new Date(x.em));
      return (
        (!this.acao() || x.acao === this.acao()) &&
        (!this.modulo() || x.modulo === this.modulo()) &&
        (!this.de() || dia >= this.de()) &&
        (!this.ate() || dia <= this.ate())
      );
    }),
  );
  protected readonly colunas: Coluna<RegistroAuditoria>[] = [
    { id: 'em', rotulo: 'seguranca.quando', valor: (x) => x.em },
    { id: 'por', rotulo: 'seguranca.quem', valor: (x) => x.por },
    { id: 'acao', rotulo: 'auditoria.acao', valor: (x) => this.t.translate(`auditoria.${x.acao}`) },
    { id: 'registro', rotulo: 'auditoria.registro', valor: (x) => this.nomeRegistro(x) },
    {
      id: 'mudancas',
      rotulo: 'auditoria.mudancas',
      valor: (x) => x.campos.map((c) => this.t.translate(`auditoria.c_${c.campo}`)).join(', '),
    },
  ];

  protected nomeModulo(m: string): string {
    return this.t.translate(
      `${['arquivos', 'fotos'].includes(m) ? 'auditoria.m_' : 'modulos.'}${m}`,
    );
  }
  /** Relatórios, cargos e seções das configurações vêm como código. */
  protected nomeRegistro(x: RegistroAuditoria): string {
    if (x.modulo === 'relatorios') return this.t.translate(`relatorios.${x.registro}`);
    if (x.modulo === 'usuarios' && x.rota?.includes('permissoes'))
      return this.t.translate(`cargos.${x.registro}`);
    if (x.modulo === 'configuracoes' && x.rota)
      return this.t.translate(`configuracoes.ir_${x.registro}`);
    return x.registro || this.nomeModulo(x.modulo);
  }
}
