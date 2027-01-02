import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Escopo } from '../../core/modelos';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Mudancas } from '../../shared/mudancas';
import {
  cabe,
  CargoEditavel,
  CARGOS_EDITAVEIS,
  CATALOGO,
  Permissao,
  PERMISSOES,
  RegraCargo,
  soNasProprias,
} from './modelos';
import { UsuariosService } from './usuarios.service';

const texto = (r: RegraCargo) => JSON.stringify([r.alcance, [...r.permissoes].sort()]);

/** O que cada cargo pode ver e fazer. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    MatButtonModule,
    Mudancas,
    RouterLink,
    RouterLinkActive,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('permissoes.titulo')"
        [descricao]="t('permissoes.descricao')"
      >
        <a mat-stroked-button routerLink="/usuarios">{{ t('permissoes.ver_usuarios') }}</a>
      </cca-cabecalho-pagina>
      <nav [attr.aria-label]="t('equipe.cargo')">
        @for (c of cargos; track c) {
          <a
            [routerLink]="['/usuarios/permissoes', c]"
            routerLinkActive="atual"
            ariaCurrentWhenActive="page"
            >{{ t('cargos.' + c) }}</a
          >
        }
      </nav>
      <p class="suave">{{ t('permissoes.direcao') }}</p>

      @if (pagina.hasValue() && regra()) {
        @let r = regra()!;
        <form class="pilha" (submit)="$event.preventDefault(); salvar()" novalidate>
          <fieldset class="cartao">
            <legend>{{ t('permissoes.alcance') }}</legend>
            @for (a of alcances; track a) {
              <label class="opcao"
                ><input
                  type="radio"
                  name="alcance"
                  [checked]="r.alcance === a"
                  (change)="mudarAlcance(a)"
                /><span>{{ t('permissoes.' + a) }}</span></label
              >
            }
          </fieldset>
          <div class="modulos">
            @for (g of grupos(); track g.modulo) {
              <fieldset class="cartao">
                <legend>{{ t('modulos.' + g.modulo) }}</legend>
                @for (p of g.permissoes; track p.codigo) {
                  <label class="opcao" [class.fora]="!possivel(p)">
                    <input
                      type="checkbox"
                      [checked]="r.permissoes.includes(p.codigo)"
                      [disabled]="!possivel(p)"
                      (change)="alternar(p)"
                    />
                    <span
                      >{{ t('permissoes.' + p.codigo) }}
                      @if (p.todasTurmas && r.alcance !== 'TODOS') {
                        <small>{{ t('permissoes.exige_todas') }}</small>
                      } @else if (soNasProprias(p) && r.alcance === 'TODOS') {
                        <small>{{ t('permissoes.so_proprias') }}</small>
                      }
                    </span>
                  </label>
                }
              </fieldset>
            }
          </div>
          <section class="cartao pilha">
            <h2>{{ t('permissoes.exclusivas') }}</h2>
            <p class="suave">{{ t('permissoes.exclusivas_texto') }}</p>
            <ul>
              @for (p of exclusivas(); track p.codigo) {
                <li>{{ t('permissoes.' + p.codigo) }}</li>
              }
            </ul>
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando() || !mudou()">
              {{ t('permissoes.salvar') }}
            </button>
            <button
              mat-stroked-button
              type="button"
              [disabled]="salvando() || noPadrao()"
              (click)="voltarAoPadrao()"
            >
              {{ t('permissoes.padrao') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico" />
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
  styles: `
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    nav a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid var(--linha);
      border-radius: 10px;
      background: var(--superficie);
      color: var(--texto);
      font-weight: 600;
      text-decoration: none;
    }
    nav a:hover {
      border-color: var(--primaria);
    }
    nav a.atual {
      background: var(--realce);
      border-color: var(--primaria);
      box-shadow: inset 0 0 0 1px var(--primaria);
    }
    .modulos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
      gap: 16px;
      align-items: start;
    }
    fieldset {
      margin: 0;
      min-width: 0;
    }
    legend {
      float: left;
      width: 100%;
      margin-bottom: 4px;
      padding: 0;
      font-weight: 700;
    }
    legend + * {
      clear: both;
    }
    .opcao input {
      flex: none;
    }
    .fora {
      color: var(--suave);
      cursor: default;
    }
    small {
      display: block;
    }
    ul {
      margin: 0;
      padding-left: 20px;
    }
  `,
})
export class PaginaPermissoes {
  private readonly servico = inject(UsuariosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  readonly cargo = input.required<string>();
  protected readonly cargos = CARGOS_EDITAVEIS;
  protected readonly alcances: Escopo[] = ['TODOS', 'PROPRIAS_TURMAS'];
  protected readonly salvando = signal(false);

  protected readonly pagina = resource({
    params: () => this.cargo(),
    loader: ({ params }) => this.servico.permissoes(params),
  });
  private readonly gravada = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly regra = linkedSignal<RegraCargo | undefined>(() => {
    const g = this.gravada();
    return g && { alcance: g.alcance, permissoes: g.permissoes };
  });
  protected readonly mudou = computed(
    () => !!this.gravada() && texto(this.regra()!) !== texto(this.gravada()!),
  );
  protected readonly noPadrao = computed(
    () => !!this.gravada() && texto(this.regra()!) === texto(this.gravada()!.padrao),
  );
  private readonly permitida = (p: Permissao) =>
    !p.somente || p.somente.includes(this.cargo() as CargoEditavel);
  protected readonly grupos = computed(() =>
    CATALOGO.map((g) => ({ ...g, permissoes: g.permissoes.filter(this.permitida) })).filter(
      (g) => g.permissoes.length,
    ),
  );
  protected readonly exclusivas = computed(() => PERMISSOES.filter((p) => !this.permitida(p)));
  protected readonly possivel = (p: Permissao) =>
    cabe(p, this.cargo() as CargoEditavel, this.regra()!);

  protected readonly soNasProprias = (p: Permissao) =>
    soNasProprias(p.codigo, this.cargo() as CargoEditavel);

  /** Tira o que deixou de ter efeito depois da mudança. */
  private aplicar(r: RegraCargo): void {
    const cargo = this.cargo() as CargoEditavel;
    let atual = r;
    for (;;) {
      const restantes = atual.permissoes.filter((c) =>
        cabe(
          PERMISSOES.find((p) => p.codigo === c)!,
          cargo,
          atual,
        ),
      );
      if (restantes.length === atual.permissoes.length) break;
      atual = { ...atual, permissoes: restantes };
    }
    this.regra.set(atual);
  }
  protected mudarAlcance(alcance: Escopo): void {
    this.aplicar({ ...this.regra()!, alcance });
  }
  protected alternar(p: Permissao): void {
    const r = this.regra()!;
    this.aplicar({
      ...r,
      permissoes: r.permissoes.includes(p.codigo)
        ? r.permissoes.filter((c) => c !== p.codigo)
        : [...r.permissoes, p.codigo],
    });
  }
  protected voltarAoPadrao(): void {
    this.regra.set(this.gravada()!.padrao);
  }

  protected async salvar(): Promise<void> {
    if (this.salvando() || !this.mudou()) return;
    this.salvando.set(true);
    try {
      this.pagina.set(await this.servico.gravarPermissoes(this.cargo(), this.regra()!));
      this.avisos.sucesso('permissoes.salvas');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () =>
    !this.mudou() ||
    this.confirmacao.perguntar({
      titulo: 'sair.titulo',
      texto: 'sair.texto',
      confirmar: 'sair.confirmar',
    });
}
