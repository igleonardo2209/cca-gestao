import { Component, computed, effect, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { lerReais, reais, validaReais } from '../../shared/dinheiro';
import { Estado } from '../../shared/estado';
import { TEXTO } from '../../shared/formularios';
import { Mudancas } from '../../shared/mudancas';
import { CamposCondicoes, grupoCondicoes, lerCondicoes, paraCampos } from '../matriculas/condicoes';
import { CAMPOS_CONTRATO, desconhecidos, MAX_TEXTO } from '../matriculas/texto-contrato';
import { TextoContrato } from '../matriculas/texto-corrido';
import { LivrosService } from '../materiais/livros.service';
import { SecaoConfiguracao } from './secao';

/** As cláusulas e os valores que já vêm preenchidos. Contrato emitido não muda. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposCondicoes,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Mudancas,
    ReactiveFormsModule,
    RouterLink,
    TextoContrato,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_contrato')"
        [descricao]="t('configuracoes.contrato_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <p>{{ t('contrato.modelos_ajuda') }}</p>
          @for (m of form.controls.modelos.controls; track m; let i = $index) {
            <section class="cartao pilha" [attr.aria-labelledby]="'modelo-' + i">
              <h2 [id]="'modelo-' + i">{{ t('contrato.modelo_n', { n: i + 1 }) }}</h2>
              <cca-campo rotulo="contrato.nome_modelo" [maximo]="80" [controle]="m.controls.nome" />
              <cca-campos-condicoes [grupo]="m.controls.condicoes" [modelo]="true" />
            </section>
          }
          <section class="cartao pilha">
            <h2>{{ t('contrato.limite') }}</h2>
            <p class="suave">{{ t('contrato.limite_ajuda') }}</p>
            <div class="grade">
              <cca-campo
                rotulo="contrato.descontoMaximo"
                ajuda="contrato.descontoMaximo_ajuda"
                [maximo]="12"
                [controle]="form.controls.descontoMaximo"
              />
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('contrato.colecoes') }}</h2>
            <p class="suave">{{ t('contrato.colecoes_ajuda') }}</p>
            <div class="grade" formGroupName="colecoes">
              @for (c of colecoes(); track c) {
                <mat-form-field appearance="outline">
                  <mat-label>{{ c }}</mat-label>
                  <select matNativeControl [formControlName]="c">
                    <option [ngValue]="0">{{ t('contrato.na_hora') }}</option>
                    @for (m of form.controls.modelos.controls; track m) {
                      <option [ngValue]="m.controls.id.value">{{ m.controls.nome.value }}</option>
                    }
                  </select>
                </mat-form-field>
              }
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('contrato.textos') }}</h2>
            <cca-campo
              rotulo="contrato.empresa"
              [maximo]="150"
              [controle]="form.controls.empresa"
            />
            <details>
              <summary>{{ t('contrato.campos') }}</summary>
              <p>{{ t('contrato.campos_ajuda') }}</p>
              <ul class="campos">
                @for (c of campos; track c) {
                  <li>[{{ c }}]</li>
                }
              </ul>
              <p>{{ t('contrato.formato') }}</p>
            </details>
            <cca-campo
              rotulo="contrato.quadro"
              [linhas]="7"
              [maximo]="3000"
              [controle]="form.controls.quadro"
            />
            <cca-campo
              rotulo="contrato.texto"
              [linhas]="18"
              [maximo]="maximo"
              [controle]="form.controls.texto"
            />
            @if (errados().length) {
              <p class="erro" role="alert">
                {{ t('erros.campo_desconhecido', { campos: errados().join(', ') }) }}
              </p>
            }
            <h3>{{ t('configuracoes.previa') }}</h3>
            <!-- Rola por dentro: precisa receber o foco para quem usa só o teclado. -->
            <div
              class="previa"
              tabindex="0"
              role="region"
              lang="pt-BR"
              [attr.aria-label]="t('configuracoes.previa')"
            >
              <cca-texto-contrato [texto]="valores().quadro ?? ''" />
              <hr />
              <cca-texto-contrato [texto]="valores().texto ?? ''" />
            </div>
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando() || errados().length > 0">
              {{ t('configuracoes.salvar') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico.contrato" />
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
    summary {
      padding: 10px 0;
      font-weight: 600;
      cursor: pointer;
    }
    .campos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 8px 0;
      padding: 0;
      list-style: none;
    }
    .campos li {
      padding: 4px 10px;
      border-radius: 8px;
      background: var(--realce);
      font-size: 0.875rem;
      user-select: all;
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .previa {
      max-height: 420px;
      overflow: auto;
      padding: 16px;
      border: 1px solid var(--linha);
      border-radius: 8px;
      color: #000;
      background: #fff;
    }
  `,
})
export class PaginaTextoContrato extends SecaoConfiguracao {
  private readonly fb = inject(FormBuilder);
  private readonly servicoLivros = inject(LivrosService);
  private readonly livros = resource({ loader: () => this.servicoLivros.listar() });
  protected readonly colecoes = signal<string[]>([]);
  protected readonly campos = CAMPOS_CONTRATO;
  protected readonly maximo = MAX_TEXTO;
  protected readonly form = this.fb.nonNullable.group({
    empresa: ['', TEXTO],
    quadro: ['', TEXTO],
    texto: ['', TEXTO],
    descontoMaximo: [
      '',
      (c: AbstractControl<string>) => (c.value.trim() ? validaReais()(c) : null),
    ],
    modelos: this.fb.array([this.novoModelo(), this.novoModelo()]),
    /** De cada coleção para o modelo dela; 0 é nenhum. */
    colecoes: this.fb.nonNullable.record<number>({}),
  });
  protected readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.value,
  });
  protected readonly errados = computed(() =>
    desconhecidos(`${this.valores().quadro}\n${this.valores().texto}`),
  );

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue() || !this.livros.hasValue()) return;
      const { modelos, descontoMaximo, ...textos } = this.pagina.value().contrato;
      const de = new Map(modelos.flatMap((m) => m.colecoes.map((c) => [c, m.id] as const)));
      const todas = [
        ...new Set([...de.keys(), ...this.livros.value().map((l) => l.colecao)]),
      ].sort();
      for (const c of todas)
        this.form.controls.colecoes.setControl(c, this.fb.nonNullable.control(de.get(c) ?? 0));
      this.colecoes.set(todas);
      this.form.reset({
        ...textos,
        descontoMaximo: descontoMaximo == null ? '' : reais(descontoMaximo),
        modelos: modelos.map(({ id, nome, condicoes }) => ({
          id,
          nome,
          condicoes: { ...paraCampos(condicoes), desconto: '0,00', material: '0,00' },
        })),
        colecoes: Object.fromEntries(todas.map((c) => [c, de.get(c) ?? 0])),
      });
    });
  }

  private novoModelo() {
    return this.fb.nonNullable.group({
      id: 0,
      nome: ['', TEXTO],
      condicoes: grupoCondicoes(this.fb),
    });
  }

  protected salvar(): Promise<void> {
    return this.gravar('contrato', () => {
      const { empresa, quadro, texto, colecoes, descontoMaximo } = this.form.getRawValue();
      const modelos = this.form.controls.modelos.controls.map((g) => {
        const { id, nome } = g.getRawValue();
        const { desconto: _d, material: _m, ...condicoes } = lerCondicoes(g.controls.condicoes);
        return { id, nome, colecoes: this.colecoes().filter((c) => colecoes[c] === id), condicoes };
      });
      return { empresa, quadro, texto, modelos, descontoMaximo: lerReais(descontoMaximo) };
    });
  }
}
