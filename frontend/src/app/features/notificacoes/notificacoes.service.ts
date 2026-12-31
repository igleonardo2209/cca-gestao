import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { ambiente } from '../../config/ambiente';
import { SessaoService } from '../../core/sessao.service';
import { Central, paraSino, TipoAviso, urgente } from './modelos';

const INTERVALO = 30_000;

/**
 * Central de notificações, a mesma para o sino, o dashboard e a página.
 * O servidor avisa na hora que mudou (D16). A consulta de tempos em tempos traz o que muda sozinho com o
 * passar do dia e vale de reserva quando o canal cai. A simulação só tem ela.
 */
@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly http = inject(HttpClient);
  private readonly estado = signal<Central | undefined>(undefined);
  private pedido = 0;

  readonly central = this.estado.asReadonly();
  readonly falhou = signal(false);
  readonly naoLidas = computed(() => this.estado()?.naoLidas ?? 0);
  readonly noSino = computed(() => paraSino(this.estado()?.itens ?? []));
  /** O começo da lista de não lidas, com as urgentes antes, para o dashboard. */
  readonly recentes = computed(
    () =>
      this.estado()
        ?.itens.filter((n) => !n.lida)
        .sort((x, y) => Number(urgente(y)) - Number(urgente(x)))
        .slice(0, 5) ?? [],
  );

  constructor() {
    const sessao = inject(SessaoService);
    effect((aoLimpar) => {
      if (!sessao.atual()) return;
      untracked(() => void this.atualizar());
      const conferir = () => {
        if (!document.hidden) void this.atualizar();
      };
      // Também com a aba escondida: é o que faz a campainha tocar enquanto a pessoa usa outro programa.
      let canal = this.ligar();
      const relogio = setInterval(() => {
        // O navegador religa sozinho, menos quando o servidor respondeu com erro, como ao reiniciar.
        if (canal?.readyState === EventSource.CLOSED) canal = this.ligar();
        void this.atualizar();
      }, INTERVALO);
      document.addEventListener('visibilitychange', conferir);
      // Outra aba mudou os dados.
      window.addEventListener('storage', conferir);
      aoLimpar(() => {
        clearInterval(relogio);
        canal?.close();
        document.removeEventListener('visibilitychange', conferir);
        window.removeEventListener('storage', conferir);
        this.pedido++;
        this.estado.set(undefined);
      });
    });
  }

  private ligar(): EventSource | null {
    if (ambiente.demonstracao) return null;
    const canal = new EventSource('/api/notificacoes/ao-vivo');
    canal.addEventListener('mudou', () => void this.atualizar());
    return canal;
  }

  /** Em segundo plano: se falhar, fica o que já estava na tela. */
  async atualizar(): Promise<void> {
    await this.receber(this.http.get<Central>('/api/notificacoes')).catch(() => null);
  }
  marcar = (id: number, lida: boolean) =>
    this.receber(this.http.put<Central>(`/api/notificacoes/${id}`, { lida }));
  marcarTodas = () => this.receber(this.http.post<Central>('/api/notificacoes/lidas', {}));
  desligar = (desligados: TipoAviso[]) =>
    this.receber(this.http.put<Central>('/api/notificacoes/preferencias', { desligados }));

  /** Só vale a resposta do último pedido: uma consulta antiga não desfaz o que a pessoa marcou. */
  private async receber(resposta: Observable<Central>): Promise<void> {
    const este = ++this.pedido;
    try {
      const central = await firstValueFrom(resposta);
      if (este !== this.pedido) return;
      this.estado.set(central);
      this.falhou.set(false);
    } catch (e) {
      if (este === this.pedido) this.falhou.set(true);
      throw e;
    }
  }
}
