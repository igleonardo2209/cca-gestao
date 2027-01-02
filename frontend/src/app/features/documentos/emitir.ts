import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, dataValida, hojeIso } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { CorrecaoCertificado } from './correcao-certificado';
import { DocumentosService } from './documentos.service';
import { FolhaDocumento } from './folha';
import {
  AlunoParaDocumento,
  Correcao,
  Documento,
  OpcoesDocumento,
  PedidoDocumento,
  TipoDocumento,
  TIPOS_DOCUMENTO,
} from './modelos';

/** Primeiro o aluno, depois o documento. A prévia mostra a folha antes de numerar. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    Celula,
    CorrecaoCertificado,
    DataLocalPipe,
    Estado,
    Etiqueta,
    FolhaDocumento,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('documentos.emitir')"
        [descricao]="opcoes.hasValue() ? '' : t('documentos.escolha_aluno')"
      >
        <a mat-stroked-button routerLink="/documentos">{{ t('documentos.ver_todos') }}</a>
      </cca-cabecalho-pagina>
      @if (alunos.isLoading() || opcoes.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (alunos.error() || opcoes.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="recarregar()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else if (opcoes.value()) {
        @let o = opcoes.value()!;
        <section class="cartao pilha">
          <div class="topo">
            <h2>{{ o.aluno.nome }} ({{ o.aluno.codigo }})</h2>
            <a mat-stroked-button routerLink="/documentos/novo">{{ t('documentos.trocar') }}</a>
          </div>
          <fieldset class="limpo">
            <legend>{{ t('documentos.documento') }}</legend>
            @for (x of tipos; track x) {
              <label class="opcao">
                <input
                  type="radio"
                  name="tipo"
                  [checked]="tipo() === x"
                  [disabled]="!pode(o, x)"
                  (change)="tipo.set(x)"
                />
                <span
                  >{{ t('documentos.' + x) }}
                  @if (!pode(o, x)) {
                    <span class="suave">{{ t('documentos.falta_' + x) }}</span>
                  }
                </span>
              </label>
            }
          </fieldset>
          @if (tipo() === 'FREQUENCIA') {
            <div class="grade">
              <cca-campo rotulo="documentos.de" tipo="date" [controle]="de" />
              <cca-campo rotulo="documentos.ate" tipo="date" [controle]="ate" />
            </div>
          }
          @if (tipo() === 'CONCLUSAO') {
            <mat-form-field appearance="outline">
              <mat-label>{{ t('documentos.livro') }}</mat-label>
              <select
                matNativeControl
                [value]="livro()"
                (change)="livro.set($any($event.target).value)"
              >
                @for (c of o.concluidos; track c.chave) {
                  <option [value]="c.chave">
                    {{ c.idioma }}: {{ c.livro }} ({{ c.em | dataLocal }})
                  </option>
                }
              </select>
            </mat-form-field>
          }
          @if (certificado(); as c) {
            @if (podeCorrigir) {
              <cca-correcao-certificado [certificado]="c" (correcao)="correcao.set($event)" />
            } @else if (!c.horas) {
              <p class="erro" role="status">{{ t('erros.documento_sem_horas') }}</p>
            }
          }
          <div class="acoes">
            <button
              mat-flat-button
              type="button"
              [disabled]="emitindo() || !folha() || !completo()"
              (click)="emitir()"
            >
              {{ t('documentos.emitir_numerar') }}
            </button>
          </div>
          <p class="suave">{{ t('documentos.emitir_ajuda') }}</p>
        </section>
        @if (previa.error()) {
          <p class="cartao erro" role="alert">{{ erro() }}</p>
        } @else if (folha(); as d) {
          <cca-folha-documento [documento]="d" />
        } @else if (previa.isLoading()) {
          <cca-estado tipo="carregando" />
        } @else if (tipo() === 'FREQUENCIA') {
          <p class="cartao" role="status">{{ t('documentos.periodo_invalido') }}</p>
        }
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="alunos.value() ?? []"
          [titulo]="t('modulos.alunos')"
        >
          <ng-template ccaCelula="situacao" let-x>
            <cca-etiqueta [tom]="x.ativo ? 'sucesso' : 'neutro'">{{ situacao(x) }}</cca-etiqueta>
          </ng-template>
          <ng-template ccaCelula="acao" let-x>
            <a
              mat-stroked-button
              routerLink="/documentos/novo"
              [queryParams]="{ aluno: x.id }"
              [attr.aria-label]="t('documentos.escolher') + ': ' + x.nome"
              >{{ t('documentos.escolher') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
})
export class EmitirDocumento {
  private readonly servico = inject(DocumentosService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);
  /** Vem do endereço, para a ficha do aluno abrir direto aqui. */
  readonly aluno = input<string>();

  protected readonly tipos = TIPOS_DOCUMENTO;
  protected readonly emitindo = signal(false);
  protected readonly alunos = resource({
    params: () => (this.aluno() ? undefined : {}),
    loader: () => this.servico.alunos(),
  });
  protected readonly opcoes = resource({
    params: () => Number(this.aluno()) || undefined,
    loader: ({ params }) => this.servico.opcoes(params),
  });
  private readonly atuais = computed(() =>
    this.opcoes.hasValue() ? this.opcoes.value() : undefined,
  );
  protected readonly tipo = linkedSignal<TipoDocumento | null>(() => {
    const o = this.atuais();
    return o ? (this.tipos.find((x) => this.pode(o, x)) ?? null) : null;
  });
  /** O último livro concluído é o mais provável. */
  protected readonly livro = linkedSignal(() => this.atuais()?.concluidos.at(-1)?.chave ?? '');
  protected readonly de = new FormControl(`${hojeIso().slice(0, 4)}-01-01`, {
    nonNullable: true,
    validators: Validators.required,
  });
  protected readonly ate = new FormControl(hojeIso(), {
    nonNullable: true,
    validators: Validators.required,
  });
  private readonly inicio = toSignal(this.de.valueChanges, { initialValue: this.de.value });
  private readonly fim = toSignal(this.ate.valueChanges, { initialValue: this.ate.value });

  private readonly pedido = computed<PedidoDocumento | undefined>(() => {
    const tipo = this.tipo();
    const alunoId = this.atuais()?.aluno.id;
    if (!tipo || !alunoId) return undefined;
    if (tipo === 'CONCLUSAO') return { alunoId, tipo, livro: this.livro() };
    if (tipo !== 'FREQUENCIA') return { alunoId, tipo };
    const [de, ate] = [this.inicio(), this.fim()];
    const certo = dataValida(de) && dataValida(ate) && de <= ate && ate <= hojeIso();
    return certo ? { alunoId, tipo, de, ate } : undefined;
  });
  protected readonly previa = resource({
    params: () => this.pedido(),
    loader: ({ params }) => this.servico.previa(params),
  });
  /** O certificado como o sistema preencheu. */
  protected readonly certificado = computed(() => {
    const c = this.previa.hasValue() ? this.previa.value().conteudo : null;
    return c?.tipo === 'CONCLUSAO' ? c : null;
  });
  protected readonly podeCorrigir = inject(SessaoService).pode('documentos:corrigir');
  /** O que a direção mudou. `undefined` com algum campo por acertar. */
  protected readonly correcao = signal<Correcao | null | undefined>(null);
  protected readonly completo = computed(() => {
    const c = this.certificado();
    if (!c) return true;
    return this.podeCorrigir ? this.correcao() !== undefined : !!c.horas;
  });
  /** A prévia já com as correções. */
  protected readonly folha = computed((): Documento | null => {
    if (!this.previa.hasValue()) return null;
    const d = this.previa.value();
    const c = this.certificado();
    const e = this.correcao();
    if (!c || !e) return d;
    const { nivel, nivelNome } = e;
    return {
      ...d,
      conteudo: { ...c, ...e, nivel: nivel.trim() || null, nivelNome: nivelNome.trim() || null },
    };
  });
  protected readonly erro = computed(() => {
    const e = this.previa.error();
    const { codigo, dados } = paraErroApi(e).problema;
    return this.t.translate(`erros.${codigo}`, dados);
  });

  protected readonly colunas: Coluna<AlunoParaDocumento>[] = [
    { id: 'codigo', rotulo: 'pessoas.codigo', valor: (x) => x.codigo },
    { id: 'nome', rotulo: 'pessoas.nome', valor: (x) => x.nome },
    { id: 'situacao', rotulo: 'alunos.situacao', valor: (x) => this.situacao(x) },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];
  protected situacao(x: AlunoParaDocumento): string {
    return this.t.translate(x.ativo ? 'documentos.ativo' : 'documentos.fora');
  }
  protected pode(o: OpcoesDocumento, tipo: TipoDocumento): boolean {
    if (tipo === 'MATRICULA') return o.matricula;
    if (tipo === 'CONCLUSAO') return o.concluidos.length > 0;
    return tipo === 'FREQUENCIA' || o.historico;
  }
  protected recarregar(): void {
    this.alunos.reload();
    this.opcoes.reload();
  }
  protected async emitir(): Promise<void> {
    const pedido = this.pedido();
    if (!pedido || this.emitindo() || !this.completo()) return;
    const correcao = this.certificado() && this.correcao();
    this.emitindo.set(true);
    try {
      const d = await this.servico.emitir({
        ...pedido,
        ...(correcao && { certificado: correcao }),
      });
      this.avisos.sucesso('documentos.pronto');
      await this.router.navigate(['/documentos', d.id], { replaceUrl: true });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.emitindo.set(false);
    }
  }
}
