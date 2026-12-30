import { effect, inject, Injectable, untracked } from '@angular/core';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { NotificacoesService } from '../notificacoes/notificacoes.service';

/** Os avisos que tocam: só pedido novo, e só para quem o recebe. */
const TOCAM = new Set(['SOLICITACAO_NOVA', 'SOLICITACAO_URGENTE']);
const CHAVE = 'cca.campainha.';
const GESTOS = ['pointerdown', 'keydown'] as const;

/** Duas notas de sino, feitas pelo próprio navegador: não há arquivo de som para baixar. */
function notas(c: AudioContext): void {
  [880, 1174.66, 1760].forEach((frequencia, i) => {
    const inicio = c.currentTime + 0.02 + i * 0.17;
    const volume = c.createGain();
    volume.gain.setValueAtTime(0.0001, inicio);
    volume.gain.exponentialRampToValueAtTime(0.28, inicio + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.85);
    volume.connect(c.destination);
    const som = c.createOscillator();
    som.type = 'sine';
    som.frequency.value = frequencia;
    som.connect(volume);
    som.start(inicio);
    som.stop(inicio + 0.9);
  });
}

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
    if (this.contexto.state === 'running') return notas(this.contexto);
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
      if (this.contexto?.state === 'running') notas(this.contexto);
    };
    const mudou = () => {
      if (this.contexto?.state === 'running') void liberar();
    };
    this.contexto?.addEventListener('statechange', mudou);
    GESTOS.forEach((g) => document.addEventListener(g, liberar, true));
  }
}
