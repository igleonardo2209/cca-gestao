import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Mudancas } from '../../shared/mudancas';
import { Documentos, ItemPapel, ITENS_PAPEL } from './modelos';
import { montarPapel } from './papel';
import { PapelTopo } from './papel-timbrado';
import { SecaoConfiguracao } from './secao';

const TIPOS = ['boletins', 'certificados'] as const;

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    Mudancas,
    PapelTopo,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_documentos')"
        [descricao]="t('configuracoes.documentos_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.textos') }}</h2>
            <cca-campo
              rotulo="configuracoes.cabecalho"
              ajuda="configuracoes.cabecalho_ajuda"
              [linhas]="2"
              [maximo]="300"
              [controle]="form.controls.cabecalho"
            />
            <cca-campo
              rotulo="configuracoes.rodape"
              ajuda="configuracoes.rodape_ajuda"
              [linhas]="2"
              [maximo]="300"
              [controle]="form.controls.rodape"
            />
          </section>
          @for (tipo of tipos; track tipo) {
            <section class="cartao pilha">
              <h2>{{ t('configuracoes.' + tipo) }}</h2>
              <fieldset class="limpo" [formGroupName]="tipo">
                <legend>{{ t('configuracoes.mostrar') }}</legend>
                <div class="grade">
                  @for (i of itens; track i) {
                    <label class="opcao"
                      ><input type="checkbox" [formControlName]="i" /><span>{{
                        t('configuracoes.' + i)
                      }}</span></label
                    >
                  }
                </div>
              </fieldset>
              <h3>{{ t('configuracoes.previa') }}</h3>
              @let p = previas()[tipo];
              <div class="previa">
                <cca-papel-topo [papel]="p" />
                @if (p.rodape) {
                  <p class="suave">{{ p.rodape }}</p>
                }
              </div>
            </section>
          }
          <p class="suave">{{ t('configuracoes.so_preenchidos') }}</p>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">
              {{ t('configuracoes.salvar') }}
            </button>
            <a mat-stroked-button routerLink="/configuracoes/instituicao">{{
              t('configuracoes.ir_instituicao')
            }}</a>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico.documentos" />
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
    .grade {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
      gap: 0 16px;
    }
    h3 {
      margin: 0;
      font-size: 1rem;
    }
    .previa {
      display: grid;
      gap: 16px;
      padding: 16px;
      border: 1px dashed var(--linha);
      border-radius: 12px;
    }
    .previa > p {
      padding-top: 12px;
      border-top: 1px solid var(--linha);
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class PaginaDocumentos extends SecaoConfiguracao {
  private readonly fb = inject(FormBuilder);
  protected readonly tipos = TIPOS;
  protected readonly itens = ITENS_PAPEL;
  private readonly escolhas = () =>
    this.fb.nonNullable.group(
      Object.fromEntries(ITENS_PAPEL.map((i) => [i, false])) as Record<ItemPapel, boolean>,
    );
  protected readonly form = this.fb.nonNullable.group({
    cabecalho: [''],
    rodape: [''],
    boletins: this.escolhas(),
    certificados: this.escolhas(),
  });
  private readonly valores = toSignal(this.form.valueChanges);
  protected readonly previas = computed(() => {
    this.valores();
    const i = this.pagina.value()!.instituicao;
    const d = this.montar();
    return {
      boletins: montarPapel(i, d, 'boletins'),
      certificados: montarPapel(i, d, 'certificados'),
    };
  });

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const { cabecalho, rodape, ...listas } = this.pagina.value().documentos;
      const marcar = (l: ItemPapel[]) =>
        Object.fromEntries(ITENS_PAPEL.map((i) => [i, l.includes(i)])) as Record<
          ItemPapel,
          boolean
        >;
      this.form.reset({
        cabecalho,
        rodape,
        boletins: marcar(listas.boletins),
        certificados: marcar(listas.certificados),
      });
    });
  }

  private montar(): Documentos {
    const v = this.form.getRawValue();
    const lista = (r: Record<ItemPapel, boolean>) => ITENS_PAPEL.filter((i) => r[i]);
    return { ...v, boletins: lista(v.boletins), certificados: lista(v.certificados) };
  }
  protected salvar(): Promise<void> {
    return this.gravar('documentos', () => this.montar());
  }
}
