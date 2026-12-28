import { Component, effect, inject } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { simplificar } from '../../shared/formatos';
import { TEXTO } from '../../shared/formularios';
import { Mudancas } from '../../shared/mudancas';
import { IdiomaEnsino } from '../materiais/modelos';
import { SecaoConfiguracao } from './secao';

const separar = (v: string) =>
  v
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
const repetidos = (l: string[]) => new Set(l.map(simplificar)).size !== l.length;

const niveisValidos = ({ value }: AbstractControl<string>) => {
  const l = separar(value ?? '');
  if (!l.length) return { required: true };
  return l.length > 20 || repetidos(l) || l.some((n) => n.length > 20) ? { niveis: true } : null;
};

const nomeRepetido = (c: AbstractControl<string>) => {
  const linhas = (c.parent?.parent as FormArray | null | undefined)?.controls ?? [];
  const nome = simplificar(c.value).trim();
  const outro = linhas.some((l) => l !== c.parent && simplificar(l.value.nome).trim() === nome);
  return nome && outro ? { repetido: true } : null;
};

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    Mudancas,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_idiomas')"
        [descricao]="t('configuracoes.idiomas_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          @for (i of form.controls.idiomas.controls; track i; let n = $index) {
            <fieldset class="cartao limpo">
              <legend class="so-leitor">
                {{ i.getRawValue().nome || t('configuracoes.novo_idioma') }}
              </legend>
              <div class="pilha">
                @if (i.controls.novo.value) {
                  <cca-campo
                    rotulo="configuracoes.idioma"
                    [maximo]="40"
                    [controle]="i.controls.nome"
                  />
                } @else {
                  <h2>{{ i.getRawValue().nome }}</h2>
                }
                <cca-campo
                  rotulo="configuracoes.niveis"
                  ajuda="configuracoes.niveis_ajuda"
                  [maximo]="300"
                  [controle]="i.controls.niveis"
                />
                @if (i.controls.novo.value) {
                  <div class="acoes">
                    <button mat-stroked-button type="button" (click)="tirar(n)">
                      {{ t('configuracoes.tirar_idioma') }}
                    </button>
                  </div>
                } @else {
                  <label class="opcao"
                    ><input type="checkbox" [formControl]="i.controls.ativo" /><span>{{
                      t('configuracoes.idioma_ativo')
                    }}</span></label
                  >
                }
              </div>
            </fieldset>
          }
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">
              {{ t('configuracoes.salvar') }}
            </button>
            <button mat-stroked-button type="button" (click)="novo()">
              {{ t('configuracoes.novo_idioma') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico.idiomas" />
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
})
export class PaginaIdiomas extends SecaoConfiguracao {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly linha = (i: IdiomaEnsino, novo: boolean) =>
    this.fb.group({
      nome: this.fb.control(i.nome, [...TEXTO, nomeRepetido]),
      niveis: this.fb.control(i.niveis.join(', '), niveisValidos),
      ativo: i.ativo,
      novo,
    });
  protected readonly form = this.fb.group({
    idiomas: this.fb.array<ReturnType<typeof this.linha>>([]),
  });

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const lista = this.form.controls.idiomas;
      lista.clear();
      for (const i of this.pagina.value().idiomas) lista.push(this.linha(i, false));
      this.form.markAsPristine();
    });
  }

  protected novo(): void {
    this.form.controls.idiomas.push(this.linha({ nome: '', niveis: [], ativo: true }, true));
    this.form.markAsDirty();
  }
  protected tirar(n: number): void {
    this.form.controls.idiomas.removeAt(n);
  }
  protected salvar(): Promise<void> {
    return this.gravar('idiomas', () =>
      this.form
        .getRawValue()
        .idiomas.map(({ nome, niveis, ativo }) => ({ nome, niveis: separar(niveis), ativo })),
    );
  }
}
