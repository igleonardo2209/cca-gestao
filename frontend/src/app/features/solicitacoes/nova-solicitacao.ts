import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { hojeIso } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { lerPaginas } from '../gerador/paginas';
import { ICONE_TIPO } from './lista-solicitacoes';
import {
  DadosSolicitacao,
  deImpressao,
  MAX_ASSUNTO,
  MAX_COPIAS,
  MAX_PAGINA,
  MAX_TEXTO,
  SETORES,
  TIPOS,
} from './modelos';
import { SolicitacoesService } from './solicitacoes.service';

/** Pedir uma impressão, um material ou outra coisa. O endereço pode trazer o livro e a prova. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FormsModule,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './nova-solicitacao.html',
  styles: `
    form {
      max-width: 860px;
    }
    p {
      margin: 0;
    }
    fieldset {
      min-width: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: 8px;
      padding: 0;
      font-weight: 700;
    }
    .tipos,
    .provas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
      gap: 10px;
    }
    .provas {
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    }
    .tipo {
      position: relative;
      display: flex;
      gap: 10px;
      align-items: center;
      min-height: 48px;
      padding: 0 14px;
      border: 1px solid var(--linha);
      border-radius: 10px;
      font-weight: 600;
      cursor: pointer;

      cca-icone {
        flex: none;
        color: var(--primaria);
      }
      &:has(:checked) {
        border-color: var(--primaria);
        box-shadow: inset 0 0 0 1px var(--primaria);
        background: var(--realce);
      }
      &:has(:focus-visible) {
        outline: 3px solid var(--primaria);
        outline-offset: 2px;
      }
    }
    .provas .tipo {
      justify-content: center;
      min-height: 44px;
      padding: 0 8px;
    }
  `,
})
export class PaginaNovaSolicitacao {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  protected readonly tipos = TIPOS;
  protected readonly setores = SETORES;
  protected readonly icones = ICONE_TIPO;
  protected readonly maxCopias = MAX_COPIAS;
  protected readonly maxAssunto = MAX_ASSUNTO;
  protected readonly maxTexto = MAX_TEXTO;
  protected readonly hoje = hojeIso();

  /** Do endereço, quando o pedido começa em outra tela. */
  readonly livroPedido = input<string>(undefined, { alias: 'livro' });
  readonly prova = input<string>();
  readonly paginas = input<string>();

  protected readonly opcoes = resource({ loader: () => this.servico.opcoes() });
  protected readonly dados = linkedSignal<DadosSolicitacao>(() => ({
    tipo: this.paginas() ? 'PAGINAS' : 'PROVA',
    setor: 'SECRETARIA',
    livroId: Number(this.livroPedido()) || null,
    prova: this.prova() ?? null,
    paginas: this.paginas() ?? '',
    copias: null,
    turmaId: null,
    assunto: '',
    detalhe: '',
    prazo: null,
    urgente: false,
  }));
  protected readonly impressao = computed(() => deImpressao(this.dados().tipo));
  /** Livro sem prova no boletim não aparece no pedido de prova. */
  protected readonly livros = computed(() =>
    (this.opcoes.value()?.livros ?? []).filter(
      (l) => this.dados().tipo !== 'PROVA' || l.provas.length,
    ),
  );
  protected readonly livro = computed(() =>
    this.livros().find((l) => l.id === this.dados().livroId),
  );
  protected readonly semPdf = computed(() => {
    const [l, d] = [this.livro(), this.dados()];
    if (!l) return false;
    return d.tipo === 'PROVA' ? !!d.prova && !l.provasComPdf.includes(d.prova) : !l.pdf;
  });
  private readonly faltas = computed((): (keyof DadosSolicitacao)[] => {
    const d = this.dados();
    const falta: [keyof DadosSolicitacao, boolean][] = this.impressao()
      ? [
          ['livroId', !this.livro()],
          ['copias', !Number.isInteger(d.copias) || d.copias! < 1 || d.copias! > MAX_COPIAS],
          ['prova', d.tipo === 'PROVA' && !this.livro()?.provas.includes(d.prova ?? '')],
          ['paginas', d.tipo === 'PAGINAS' && !lerPaginas(d.paginas, MAX_PAGINA)?.length],
        ]
      : [['assunto', !d.assunto.trim()]];
    falta.push(['prazo', !!d.prazo && d.prazo < this.hoje]);
    return falta.filter(([, x]) => x).map(([c]) => c);
  });
  private readonly tentou = signal(false);
  private readonly mudou = signal(false);
  protected readonly ocupado = signal(false);

  protected mostra = (campo: keyof DadosSolicitacao): boolean =>
    this.tentou() && this.faltas().includes(campo);
  protected mudar(d: Partial<DadosSolicitacao>): void {
    this.mudou.set(true);
    this.dados.update((antes) => ({ ...antes, ...d }));
  }
  protected async enviar(): Promise<void> {
    this.tentou.set(true);
    if (this.faltas().length || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const { id } = await this.servico.pedir(this.dados());
      this.mudou.set(false);
      this.avisos.sucesso('solicitacoes.enviada');
      await this.router.navigate(['/solicitacoes', id], { replaceUrl: true });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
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
