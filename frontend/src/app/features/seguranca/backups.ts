import { Component, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { ambiente } from '../../config/ambiente';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { ConfirmacaoForte } from './confirmacao-forte';
import { Backup, PainelBackups, PALAVRA } from './privacidade';
import { PrivacidadeService } from './privacidade.service';

@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  providers: [DataLocalPipe],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('seguranca.backups')"
        [descricao]="t('privacidade.backups_descricao')"
      >
        <a mat-stroked-button routerLink="/seguranca">{{ t('seguranca.voltar') }}</a>
        <button mat-flat-button type="button" [disabled]="ocupado()" (click)="fazer()">
          {{ t('privacidade.fazer_backup') }}
        </button>
      </cca-cabecalho-pagina>
      @if (dados.hasValue()) {
        @let d = dados.value();
        @if (demonstracao) {
          <p class="cartao">{{ t('privacidade.backup_demo') }}</p>
        }
        @for (r of d.restauracoes; track r.id) {
          <section class="cartao pilha">
            <h2>
              {{ t('privacidade.restauracao', { data: (r.backupEm | dataLocal) }) }}
              <cca-etiqueta [tom]="r.situacao === 'SOLICITADA' ? 'aviso' : 'neutro'">{{
                t('privacidade.' + r.situacao)
              }}</cca-etiqueta>
            </h2>
            <p>{{ r.motivo }}</p>
            <p class="suave">{{ r.por }} · {{ r.em | dataLocal }}</p>
            @if (r.situacao === 'SOLICITADA') {
              <p>{{ t('privacidade.restauracao_passos') }}</p>
              <div>
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="cancelar(r.id)"
                >
                  {{ t('privacidade.cancelar_restauracao') }}
                </button>
              </div>
            }
          </section>
        }
        <section class="cartao">
          <dl class="dados">
            <div>
              <dt>{{ t('privacidade.ultimo_backup') }}</dt>
              <dd>
                <strong>{{ d.ultimo | dataLocal }}</strong>
              </dd>
            </div>
            <div>
              <dt>{{ t('privacidade.ultimo_teste') }}</dt>
              <dd>
                <strong>{{ d.ultimoTeste | dataLocal }}</strong>
              </dd>
            </div>
          </dl>
        </section>
        <cca-tabela [colunas]="colunas" [linhas]="d.backups" [titulo]="t('seguranca.backups')">
          <ng-template ccaCelula="inicio" let-x>{{ x.inicio | dataLocal }}</ng-template>
          <ng-template ccaCelula="situacao" let-x>
            <cca-etiqueta [tom]="x.situacao === 'FALHOU' ? 'erro' : 'sucesso'">{{
              t('privacidade.' + x.situacao)
            }}</cca-etiqueta>
            @if (x.testadoEm) {
              <small class="suave">{{
                t('privacidade.testado', { data: (x.testadoEm | dataLocal) })
              }}</small>
            }
          </ng-template>
          <ng-template ccaCelula="acoes" let-x>
            @if (x.situacao === 'CONCLUIDO') {
              <button
                mat-stroked-button
                type="button"
                [disabled]="ocupado()"
                [attr.aria-label]="t('privacidade.restaurar') + ': ' + (x.inicio | dataLocal)"
                (click)="restaurar(x)"
              >
                {{ t('privacidade.restaurar') }}
              </button>
            } @else {
              –
            }
          </ng-template>
        </cca-tabela>
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="dados.reload()">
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
    h2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }
  `,
})
export class Backups {
  protected readonly demonstracao = ambiente.demonstracao;
  private readonly servico = inject(PrivacidadeService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly forte = inject(ConfirmacaoForte);
  private readonly t = inject(TranslocoService);
  private readonly data = inject(DataLocalPipe);
  protected readonly ocupado = signal(false);
  protected readonly dados = resource({ loader: () => this.servico.backups() });

  protected readonly colunas: Coluna<Backup>[] = [
    { id: 'inicio', rotulo: 'seguranca.quando', valor: (x) => x.inicio },
    {
      id: 'tipo',
      rotulo: 'auditoria.c_tipo',
      valor: (x) => this.t.translate(`privacidade.${x.tipo}`),
    },
    {
      id: 'situacao',
      rotulo: 'auditoria.c_situacao',
      valor: (x) => this.t.translate(`privacidade.${x.situacao}`),
    },
    {
      id: 'tamanho',
      rotulo: 'auditoria.c_tamanho',
      valor: (x) =>
        x.tamanhoBanco ? `${Math.round((x.tamanhoBanco + x.tamanhoArquivos) / 1e6)} MB` : '–',
    },
    { id: 'acoes', rotulo: 'auditoria.acao' },
  ];

  protected fazer = () =>
    this.executar('privacidade.backup_feito', () => this.servico.fazerBackup());

  protected async restaurar(x: Backup): Promise<void> {
    const ok = await this.forte.pedir({
      titulo: 'privacidade.restaurar_titulo',
      texto: 'privacidade.restaurar_texto',
      confirmar: 'privacidade.pedir_restauracao',
      dados: { data: this.data.transform(x.inicio) },
      palavra: PALAVRA.restaurar,
      comMotivo: true,
      enviar: async (d) => this.dados.set(await this.servico.restaurar(x.id, d)),
    });
    if (ok) {
      this.avisos.sucesso('privacidade.restauracao_pedida');
      scrollTo({ top: 0 });
    }
  }
  protected async cancelar(id: number): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'privacidade.cancelar_titulo',
      texto: 'privacidade.cancelar_texto',
      confirmar: 'privacidade.cancelar_restauracao',
    });
    if (ok)
      await this.executar('privacidade.restauracao_cancelada', () =>
        this.servico.cancelarRestauracao(id),
      );
  }
  private async executar(aviso: string, acao: () => Promise<PainelBackups>): Promise<void> {
    this.ocupado.set(true);
    try {
      this.dados.set(await acao());
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
