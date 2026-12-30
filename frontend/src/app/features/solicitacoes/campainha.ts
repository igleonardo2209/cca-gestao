import { effect, inject, Injectable, untracked } from '@angular/core';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Notificacao } from '../notificacoes/modelos';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { setorDe } from './modelos';
import { SolicitacoesService } from './solicitacoes.service';
import { tocarSino } from './som';

/** Os avisos que tocam: só pedido novo, e só para quem o recebe. */
const TOCAM = new Set(['SOLICITACAO_NOVA', 'SOLICITACAO_URGENTE']);
const CHAVE = 'cca.campainha.';
const GESTOS = ['pointerdown', 'keydown'] as const;

/**
 * Toca quando chega uma solicitação nova, uma vez cada, em qualquer página do sistema,
 * e quando a pessoa entra e há pedido pendente para o setor dela.
 */
@Injectable({ providedIn: 'root' })
export class Campainha {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly solicitacoes = inject(SolicitacoesService);
  private readonly preferencias = inject(PreferenciasService).atual;
  private contexto?: AudioContext;
  private esperando = false;
  /** A última entrada já conferida (`SessaoService.entradas`). */
  private entrada = 0;

  constructor() {
    const { central } = inject(NotificacoesService);
    effect(() => {
      const itens = central()?.itens;
      const pessoa = this.sessao.atual()?.colaboradorId;
      if (itens && pessoa) untracked(() => void this.conferir(itens, pessoa));
    });
  }

  private async conferir(itens: Notificacao[], pessoa: number): Promise<void> {
    const entrou = this.sessao.entradas() !== this.entrada;
    this.entrada = this.sessao.entradas();
    const novo = itens.find((n) => !n.lida && TOCAM.has(n.texto));
    const chave = CHAVE + pessoa;
    if (novo && novo.em > (localStorage.getItem(chave) ?? '')) {
      localStorage.setItem(chave, novo.em);
      return this.anunciar(
        novo.texto === 'SOLICITACAO_URGENTE'
          ? 'solicitacoes.chegou_urgente'
          : 'solicitacoes.chegou',
        { nome: novo.dados['nome'] },
      );
    }
    // Quem entra com pedido à espera também ouve, mesmo que já tenha ouvido antes.
    if (!entrou || !setorDe(this.sessao.atual()!.cargo)) return;
    const lista = await this.solicitacoes.listar().catch(() => []);
    const n = lista.filter((s) => s.paraMim && s.situacao === 'ABERTA').length;
    if (n && this.sessao.atual()?.colaboradorId === pessoa)
      this.anunciar(n === 1 ? 'solicitacoes.espera_uma' : 'solicitacoes.esperam', { n });
  }
  private anunciar(texto: string, dados: Record<string, unknown>): void {
    this.avisos.sucesso(texto, dados);
    if (this.ligada()) void this.tocar();
  }

  ligada = (): boolean => this.preferencias().somSolicitacoes !== false;

  async tocar(): Promise<void> {
    this.contexto ??= new AudioContext();
    if (this.contexto.state !== 'running')
      // Fica pendente, sem erro, até a pessoa mexer na página.
      void this.contexto.resume().catch(() => undefined);
    await Promise.resolve();
    if (this.contexto.state === 'running') return tocarSino(this.contexto);
    this.quandoPuder();
  }
  /** O navegador só libera som depois de um toque ou tecla na página. */
  private quandoPuder(): void {
    if (this.esperando) return;
    this.esperando = true;
    const liberar = async () => {
      GESTOS.forEach((g) => document.removeEventListener(g, liberar, true));
      this.contexto?.removeEventListener('statechange', mudou);
      this.esperando = false;
      await this.contexto?.resume().catch(() => undefined);
      if (this.contexto?.state === 'running') tocarSino(this.contexto);
    };
    const mudou = () => {
      if (this.contexto?.state === 'running') void liberar();
    };
    this.contexto?.addEventListener('statechange', mudou);
    GESTOS.forEach((g) => document.addEventListener(g, liberar, true));
  }
}
