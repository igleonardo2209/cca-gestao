import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { QuandoPipe } from '../../shared/quando';
import { TOM_SITUACAO } from './lista-solicitacoes';
import { emAberto, MAX_TEXTO, rotuloDe, SituacaoSolicitacao, Solicitacao } from './modelos';
import { SolicitacoesService } from './solicitacoes.service';
import { TituloSolicitacaoPipe } from './titulo-solicitacao';

/** Um pedido: os dados, as ações de quem atende ou pediu e a conversa entre os dois. */
@Component({
  imports: [
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    QuandoPipe,
    RouterLink,
    TituloSolicitacaoPipe,
    TranslocoDirective,
  ],
  templateUrl: './solicitacao.html',
  styles: `
    .colunas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
      gap: 20px;
      align-items: start;
    }
    .situacao,
    p {
      margin: 0;
    }
    dl {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
      gap: 14px 20px;
      margin: 0;
    }
    dt {
      color: var(--suave);
      font-size: 0.875rem;
    }
    dd {
      margin: 0;
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .destaque {
      font-size: 1.5rem;
      line-height: 1.2;
    }
    .inteira {
      grid-column: 1 / -1;
    }
    .texto-livre {
      font-weight: 400;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    ol {
      display: grid;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      padding-left: 14px;
      border-left: 3px solid var(--linha);
    }
    .mensagem {
      padding: 10px 14px;
      border-left-color: var(--primaria);
      border-radius: 0 10px 10px 0;
      background: var(--realce);
    }
  `,
})
export class PaginaSolicitacao {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly podeImprimir = inject(SessaoService).pode('gerador:ver');
  protected readonly tons = TOM_SITUACAO;
  protected readonly rotulo = rotuloDe;
  protected readonly maxTexto = MAX_TEXTO;
  readonly id = input.required<string>();

  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly pedido = linkedSignal(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly aberto = computed(() => {
    const s = this.pedido();
    return !!s && emAberto(s.situacao);
  });
  protected readonly recusando = signal(false);
  protected readonly ocupado = signal(false);

  constructor() {
    // O outro lado respondeu enquanto a página estava aberta.
    effect(() => {
      this.servico.novidade();
      untracked(() => this.pagina.reload());
    });
  }

  protected imprimir = (s: Solicitacao) => ({
    livro: s.livroId,
    ...(s.prova ? { prova: s.prova } : { paginas: s.paginas }),
  });
  protected async mudar(situacao: SituacaoSolicitacao, texto = ''): Promise<void> {
    await this.executar(
      () => this.servico.mudar(Number(this.id()), situacao, texto),
      `solicitacoes.feito_${situacao}`,
    );
    if (!this.aberto()) this.recusando.set(false);
  }
  protected async cancelar(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'solicitacoes.cancelar_titulo',
      texto: 'solicitacoes.cancelar_texto',
      confirmar: 'solicitacoes.cancelar',
    });
    if (sim) await this.mudar('CANCELADA');
  }
  protected finalizar = (): Promise<boolean> =>
    this.executar(() => this.servico.finalizar(Number(this.id())), 'solicitacoes.feito_FINALIZADA');
  protected async escrever(campo: HTMLTextAreaElement): Promise<void> {
    const texto = campo.value.trim();
    if (!texto) return;
    if (
      await this.executar(
        () => this.servico.escrever(Number(this.id()), texto),
        'solicitacoes.mensagem_enviada',
      )
    )
      campo.value = '';
  }
  private async executar(acao: () => Promise<Solicitacao>, feito: string): Promise<boolean> {
    if (this.ocupado()) return false;
    this.ocupado.set(true);
    try {
      this.pedido.set(await acao());
      this.avisos.sucesso(feito);
      return true;
    } catch (e) {
      this.avisos.erro(e);
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
}
