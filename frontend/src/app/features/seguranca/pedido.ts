import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { ConfirmacaoForte } from './confirmacao-forte';
import { ExportacaoLgpd } from './exportacao-lgpd';
import { PALAVRA, PedidoLgpd } from './privacidade';
import { PrivacidadeService } from './privacidade.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pedido.hasValue()) {
        @let p = pedido.value();
        <cca-cabecalho-pagina
          [titulo]="t('privacidade.P_' + p.tipo)"
          [descricao]="p.titular.nome + (p.titular.codigo ? ' (' + p.titular.codigo + ')' : '')"
        >
          <a mat-stroked-button routerLink="/seguranca/lgpd">{{ t('privacidade.voltar') }}</a>
        </cca-cabecalho-pagina>
        <section class="cartao pilha">
          <div>
            <cca-etiqueta [tom]="p.situacao === 'ABERTO' ? 'aviso' : 'sucesso'">{{
              t('privacidade.' + p.situacao)
            }}</cca-etiqueta>
          </div>
          <dl class="dados">
            <div>
              <dt>{{ t('privacidade.recebido') }}</dt>
              <dd>{{ p.em | dataLocal }} · {{ p.por }}</dd>
            </div>
            <div>
              <dt>{{ t('privacidade.prazo') }}</dt>
              <dd>{{ p.prazo | dataLocal }}</dd>
            </div>
            @if (p.solicitante) {
              <div>
                <dt>{{ t('privacidade.solicitante') }}</dt>
                <dd>{{ p.solicitante }}</dd>
              </div>
            }
            @if (p.detalhe) {
              <div>
                <dt>{{ t('privacidade.detalhe') }}</dt>
                <dd>{{ p.detalhe }}</dd>
              </div>
            }
            @if (p.concluidoEm) {
              <div>
                <dt>{{ t('privacidade.resposta') }}</dt>
                <dd>{{ p.resposta }}</dd>
              </div>
              <div>
                <dt>{{ t('privacidade.concluido') }}</dt>
                <dd>{{ p.concluidoEm | dataLocal }}</dd>
              </div>
            }
          </dl>
        </section>
        @if (p.situacao === 'ABERTO') {
          <section class="cartao pilha">
            <h2>{{ t('privacidade.como_atender') }}</h2>
            <p>{{ t('privacidade.H_' + p.tipo) }}</p>
            @if (p.tipo === 'EXCLUSAO' && !p.titular.anonimizado && !p.titular.anonimizavel) {
              <p class="suave">
                {{
                  t(
                    p.titular.tipo === 'equipe'
                      ? 'privacidade.equipe_guarda'
                      : 'erros.titular_ativo'
                  )
                }}
              </p>
            }
            <div class="acoes">
              @if (!p.titular.anonimizado) {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="exportar(p)"
                >
                  {{ t('privacidade.baixar') }}
                </button>
                @if (ficha(); as f) {
                  <a mat-stroked-button [routerLink]="f">{{ t('privacidade.abrir_ficha') }}</a>
                }
                @if (p.tipo === 'EXCLUSAO' && p.titular.anonimizavel) {
                  <button mat-flat-button type="button" (click)="anonimizar(p)">
                    {{ t('privacidade.anonimizar') }}
                  </button>
                }
              }
            </div>
          </section>
          <form
            class="cartao pilha"
            [formGroup]="form"
            novalidate
            (ngSubmit)="concluir('ATENDIDO')"
          >
            <h2>{{ t('privacidade.concluir') }}</h2>
            <cca-campo
              rotulo="privacidade.resposta"
              [linhas]="3"
              [maximo]="1000"
              [controle]="form.controls.resposta"
            />
            <div class="acoes">
              <button mat-flat-button type="submit" [disabled]="ocupado()">
                {{ t('privacidade.atender') }}
              </button>
              <button
                mat-stroked-button
                type="button"
                [disabled]="ocupado()"
                (click)="concluir('NEGADO')"
              >
                {{ t('privacidade.negar') }}
              </button>
            </div>
          </form>
        }
      } @else if (pedido.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pedido.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class PedidoPagina {
  private readonly servico = inject(PrivacidadeService);
  private readonly avisos = inject(AvisosService);
  private readonly forte = inject(ConfirmacaoForte);
  private readonly exportacao = inject(ExportacaoLgpd);
  readonly id = input.required<string>();
  protected readonly ocupado = signal(false);
  protected readonly pedido = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.pedido(params),
  });
  protected readonly form = inject(FormBuilder).nonNullable.group({ resposta: ['', TEXTO] });
  protected readonly ficha = computed(() => {
    const t = this.pedido.hasValue() ? this.pedido.value().titular : null;
    if (!t || t.tipo === 'equipe') return null;
    return t.tipo === 'alunos' ? ['/alunos', t.id] : ['/alunos/responsaveis', t.id];
  });

  protected exportar = (p: PedidoLgpd) =>
    this.executar('privacidade.baixado', () => this.exportacao.baixar(p.titular));

  protected async anonimizar(p: PedidoLgpd): Promise<void> {
    const ok = await this.forte.pedir({
      titulo: 'privacidade.anonimizar_titulo',
      texto: 'privacidade.anonimizar_texto',
      confirmar: 'privacidade.anonimizar',
      dados: { nome: p.titular.nome },
      palavra: PALAVRA.anonimizar,
      enviar: async (d) => {
        await this.servico.anonimizar(p.titular.tipo, p.titular.id, d);
      },
    });
    if (!ok) return;
    this.avisos.sucesso('privacidade.anonimizado');
    this.pedido.set(await this.servico.pedido(p.id));
  }
  protected async concluir(situacao: 'ATENDIDO' | 'NEGADO'): Promise<void> {
    if (!conferir(this.form)) return;
    await this.executar('privacidade.pedido_concluido', async () =>
      this.pedido.set(
        await this.servico.concluir(Number(this.id()), situacao, this.form.getRawValue().resposta),
      ),
    );
  }
  private async executar(aviso: string, acao: () => Promise<unknown>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await acao();
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
