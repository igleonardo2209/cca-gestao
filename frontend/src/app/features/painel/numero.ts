import { Component, computed, inject, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiArrowDown, mdiArrowUp } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { Icone } from '../../shared/icone';

export type TomNumero = 'vermelho' | 'azul' | 'roxo' | 'laranja';

/** Um número do dashboard. O cartão inteiro leva aos registros. */
@Component({
  selector: 'cca-numero',
  imports: [Icone, RouterLink, TranslocoDirective],
  template: `
    <a
      *transloco="let t"
      class="cartao"
      [class]="'cartao ' + tom()"
      [routerLink]="rota()"
      [queryParams]="filtro()"
    >
      <span class="selo"><cca-icone [desenho]="icone()" /></span>
      <span class="corpo">
        <span class="rotulo">{{ rotulo() }}</span>
        <strong>{{ valor() }}</strong>
        @if (detalhe()) {
          <span class="suave detalhe">{{ detalhe() }}</span>
        }
        @if (diferenca(); as d) {
          <span class="variacao" [class.menos]="d < 0"
            ><cca-icone [desenho]="d > 0 ? icones.sobe : icones.desce" />{{ variacao() }}</span
          >
          <span class="suave detalhe">{{ t('painel.mes_anterior') }}</span>
        } @else if (antes() !== undefined) {
          <span class="suave detalhe">{{ t('painel.mes_igual') }}</span>
        }
      </span>
    </a>
  `,
  styles: `
    a {
      --cor: var(--vermelho);
      display: flex;
      gap: 16px;
      align-items: flex-start;
      height: 100%;
      min-height: 132px;
      box-sizing: border-box;
      padding: 18px;
      border: 1px solid color-mix(in srgb, var(--cor) 18%, transparent);
      border-left: 5px solid var(--cor);
      background: var(--vermelho-fundo);
      color: var(--texto);
      text-decoration: none;
      transition: border-color 0.15s;
    }
    .azul {
      --cor: var(--azul);
      background: var(--azul-fundo);
    }
    .roxo {
      --cor: var(--roxo);
      background: var(--roxo-fundo);
    }
    .laranja {
      --cor: var(--laranja);
      background: var(--laranja-fundo);
    }
    a:hover {
      border-color: var(--cor);
    }
    .selo {
      width: 52px;
      height: 48px;
      background: var(--vermelho-selo);
      color: var(--cor);
    }
    .azul .selo {
      background: var(--azul-selo);
    }
    .roxo .selo {
      background: var(--roxo-selo);
    }
    .laranja .selo {
      background: var(--laranja-selo);
    }
    .selo cca-icone {
      width: 2rem;
      height: 2rem;
    }
    .corpo {
      flex: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 0 12px;
      align-items: end;
      min-width: 0;
    }
    .rotulo,
    .detalhe {
      flex-basis: 100%;
    }
    .rotulo {
      font-weight: 600;
    }
    strong {
      font-size: 2.125rem;
      font-weight: 800;
      line-height: 1.2;
    }
    .detalhe {
      font-size: 0.875rem;
    }
    .variacao {
      /* Um número comprido passa para a linha de baixo, em vez de sair do cartão. */
      display: inline-flex;
      gap: 4px;
      align-items: center;
      margin-left: auto;
      padding-bottom: 6px;
      color: var(--sucesso);
      font-weight: 600;
      white-space: nowrap;
    }
    .variacao.menos {
      color: var(--erro);
    }
    .variacao cca-icone {
      width: 1.125rem;
      height: 1.125rem;
    }
    @media (max-width: 479px) {
      a {
        flex-wrap: wrap;
        gap: 10px;
        padding: 14px;
      }
      .corpo {
        flex-basis: 100%;
      }
      .variacao {
        flex-basis: 100%;
        margin: 0;
        padding: 0;
      }
    }
  `,
})
export class Numero {
  private readonly preferencias = inject(PreferenciasService).atual;
  readonly icone = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly valor = input.required<number>();
  readonly tom = input<TomNumero>('azul');
  readonly detalhe = input('');
  /** O mesmo número no fim do mês passado. Sem ele, não há comparação. */
  readonly antes = input<number>();
  /** Mostra a variação em percentual; senão, a diferença com este texto. */
  readonly unidade = input<(n: string) => string>();
  readonly rota = input.required<string>();
  readonly filtro = input<Params>();

  protected readonly icones = { sobe: mdiArrowUp, desce: mdiArrowDown };
  protected readonly diferenca = computed(() => this.valor() - (this.antes() ?? this.valor()));
  protected readonly variacao = computed(() => {
    const [d, antes, unidade] = [this.diferenca(), this.antes(), this.unidade()];
    const escrever = (n: number, opcoes: Intl.NumberFormatOptions = {}) =>
      n.toLocaleString(this.preferencias().idioma, { signDisplay: 'always', ...opcoes });
    // De zero para algum número não existe percentual.
    if (unidade || !antes) return unidade ? unidade(escrever(d)) : escrever(d);
    return escrever(d / antes, { style: 'percent', maximumFractionDigits: 1 });
  });
}
