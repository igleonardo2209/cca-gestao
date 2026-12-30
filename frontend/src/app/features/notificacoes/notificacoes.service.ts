import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { SessaoService } from '../../core/sessao.service';
import { Central, paraSino, TipoAviso, urgente } from './modelos';

const INTERVALO = 30_000;

/**
 * Central de notificações, a mesma para o sino, o dashboard e a página.
 * Na simulação, consulta de tempos em tempos; na integração, o servidor passa a enviar na hora (D16).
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
      const relogio = setInterval(() => void this.atualizar(), INTERVALO);
      document.addEventListener('visibilitychange', conferir);
      // Outra aba mudou os dados.
      window.addEventListener('storage', conferir);
      aoLimpar(() => {
        clearInterval(relogio);
        document.removeEventListener('visibilitychange', conferir);
        window.removeEventListener('storage', conferir);
        this.pedido++;
        this.estado.set(undefined);
      });
    });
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
