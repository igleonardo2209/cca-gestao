import { effect, inject, Injectable, untracked } from '@angular/core';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { tocarSino } from './som';

/** Os avisos que tocam: só pedido novo, e só para quem o recebe. */
const TOCAM = new Set(['SOLICITACAO_NOVA', 'SOLICITACAO_URGENTE']);
const CHAVE = 'cca.campainha.';
const GESTOS = ['pointerdown', 'keydown'] as const;

/** Toca quando chega uma solicitação nova. Cada uma toca uma vez, em qualquer página do sistema. */
@Injectable({ providedIn: 'root' })
export class Campainha {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly preferencias = inject(PreferenciasService).atual;
  private contexto?: AudioContext;
  private esperando = false;

  constructor() {
    const { central } = inject(NotificacoesService);
    effect(() => {
      const itens = central()?.itens;
      const pessoa = this.sessao.atual()?.colaboradorId;
      if (!itens || !pessoa) return;
      const [novo] = itens.filter((n) => !n.lida && TOCAM.has(n.texto));
      if (!novo) return;
      untracked(() => {
        const chave = CHAVE + pessoa;
        if (novo.em <= (localStorage.getItem(chave) ?? '')) return;
        localStorage.setItem(chave, novo.em);
        this.avisos.sucesso(
          novo.texto === 'SOLICITACAO_URGENTE'
            ? 'solicitacoes.chegou_urgente'
            : 'solicitacoes.chegou',
          { nome: novo.dados['nome'] },
        );
        if (this.ligada()) void this.tocar();
      });
    });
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
