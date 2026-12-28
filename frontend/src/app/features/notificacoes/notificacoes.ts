import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { ListaNotificacoes } from './lista-notificacoes';
import { TipoAviso, TIPOS_AVISO, TIPOS_OPCIONAIS } from './modelos';
import { NotificacoesService } from './notificacoes.service';

/** Histórico e preferências. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    ListaNotificacoes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('notificacoes.titulo')"
        [descricao]="t('notificacoes.descricao')"
      >
        @if (servico.naoLidas()) {
          <button mat-stroked-button type="button" (click)="todasLidas()">
            {{ t('notificacoes.marcar_todas') }}
          </button>
        }
      </cca-cabecalho-pagina>
      @if (servico.central(); as c) {
        <section class="cartao pilha">
          <div class="filtros">
            <mat-form-field appearance="outline" subscriptSizing="dynamic">
              <mat-label>{{ t('notificacoes.tipo') }}</mat-label>
              <select matNativeControl #p (change)="filtrar({ tipo: p.value || null })">
                <option value="">{{ t('alunos.todos') }}</option>
                @for (x of tipos; track x) {
                  <option [value]="x" [selected]="x === tipo()">
                    {{ t('notificacoes.' + x) }}
                  </option>
                }
              </select>
            </mat-form-field>
            <label class="opcao"
              ><input
                type="checkbox"
                #n
                [checked]="!!naoLidas()"
                (change)="filtrar({ naoLidas: n.checked ? 1 : null })"
              />{{ t('notificacoes.so_nao_lidas') }}</label
            >
          </div>
          @if (lista().length) {
            <cca-lista-notificacoes [itens]="lista()" />
          } @else {
            <cca-estado
              tipo="vazio"
              [mensagem]="
                t(tipo() || naoLidas() ? 'notificacoes.vazio_filtro' : 'notificacoes.vazio')
              "
            />
          }
        </section>
        <section class="cartao pilha">
          <fieldset class="limpo">
            <legend>{{ t('notificacoes.preferencias') }}</legend>
            <p class="suave">{{ t('notificacoes.preferencias_ajuda') }}</p>
            <div class="grade">
              @for (x of opcionais; track x) {
                <label class="opcao"
                  ><input
                    type="checkbox"
                    [checked]="!c.desligados.includes(x)"
                    (change)="alternar(x)"
                  />{{ t('notificacoes.' + x) }}</label
                >
              }
            </div>
          </fieldset>
        </section>
      } @else if (servico.falhou()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="servico.atualizar()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class PaginaNotificacoes {
  protected readonly servico = inject(NotificacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  readonly tipo = input<string>();
  readonly naoLidas = input<string>();
  protected readonly tipos = TIPOS_AVISO;
  protected readonly opcionais = TIPOS_OPCIONAIS;
  protected readonly lista = computed(
    () =>
      this.servico
        .central()
        ?.itens.filter(
          (n) => (!this.tipo() || n.tipo === this.tipo()) && (!this.naoLidas() || !n.lida),
        ) ?? [],
  );

  protected filtrar(mudanca: Record<string, string | number | null>): void {
    void this.router.navigate([], {
      queryParams: mudanca,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
  protected async todasLidas(): Promise<void> {
    await this.servico.marcarTodas().catch((e) => this.avisos.erro(e));
  }
  protected async alternar(tipo: TipoAviso): Promise<void> {
    const antes = this.servico.central()!.desligados;
    const depois = antes.includes(tipo) ? antes.filter((x) => x !== tipo) : [...antes, tipo];
    try {
      await this.servico.desligar(depois);
      this.avisos.sucesso('notificacoes.preferencias_salvas');
    } catch (e) {
      this.avisos.erro(e);
    }
  }
}
