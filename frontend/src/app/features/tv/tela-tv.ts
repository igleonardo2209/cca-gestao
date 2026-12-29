import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiFullscreen,
  mdiPause,
  mdiPlay,
  mdiWifiOff,
} from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { AniversariosTv } from './aniversarios-tv';
import { AvisosTv } from './avisos-tv';
import { Champions } from './champions';
import { EventosTv } from './eventos-tv';
import { TelaTv } from './modelos';
import { quadrosDe } from './quadros';
import { TvService } from './tv.service';

const MINUTO = 60_000;
/** Sem ninguém mexer, os botões somem. */
const OCIOSO = 6_000;

/** A tela da recepção: os painéis se alternam sozinhos, sem ninguém por perto. */
@Component({
  imports: [AniversariosTv, AvisosTv, Champions, EventosTv, Icone, TranslocoDirective],
  host: {
    '[class.parado]': 'parado()',
    '[class.pausado]': 'pausado()',
    '(document:pointermove)': 'acordar()',
    '(document:pointerdown)': 'acordar()',
    '(document:keydown)': 'acordar()',
    '(document:visibilitychange)': 'manterAcesa()',
  },
  templateUrl: './tela-tv.html',
  styleUrl: './tela-tv.scss',
})
export class PaginaTelaTv {
  private readonly servico = inject(TvService);
  private readonly router = inject(Router);
  private readonly sessao = inject(SessaoService);
  private readonly preferencias = inject(PreferenciasService).atual;
  /** Abre em um painel certo, para conferir como ele está. */
  readonly painel = input<string>();

  protected readonly icones = {
    anterior: mdiChevronLeft,
    proximo: mdiChevronRight,
    pausar: mdiPause,
    seguir: mdiPlay,
    cheia: mdiFullscreen,
    sair: mdiClose,
    rede: mdiWifiOff,
  };
  protected readonly dados = signal<TelaTv | null>(null);
  /** A última leitura falhou: continua mostrando o que já tinha. */
  protected readonly semRede = signal(false);
  protected readonly pausado = signal(false);
  protected readonly parado = signal(false);
  protected readonly agora = signal(new Date());
  protected readonly quadros = computed(() => quadrosDe(this.dados()));
  private readonly posicao = signal(0);
  protected readonly indice = computed(() => {
    const n = this.quadros().length;
    return n ? ((this.posicao() % n) + n) % n : 0;
  });
  protected readonly atual = computed(() => this.quadros()[this.indice()]);
  protected readonly segundos = computed(() => this.dados()?.ajustes.segundos ?? 0);
  private readonly total = computed(() => this.quadros().length);
  /** A conta da TV sai do sistema; as outras pessoas só voltam. */
  protected readonly daTv = this.sessao.pode('tv:exibir');

  protected readonly hora = computed(() => this.formatar({ hour: '2-digit', minute: '2-digit' }));
  protected readonly data = computed(() =>
    this.formatar({ weekday: 'long', day: 'numeric', month: 'long' }),
  );
  private relogioOcioso?: ReturnType<typeof setTimeout>;
  private inicioFeito = false;

  constructor() {
    inject(Title).setTitle('TV · CCA');
    void this.atualizar();
    this.acordar();
    void this.manterAcesa();
    const segundo = setInterval(() => this.agora.set(new Date()), 1000);
    const leitura = setInterval(() => void this.atualizar(), MINUTO);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(segundo);
      clearInterval(leitura);
      clearTimeout(this.relogioOcioso);
    });
    // Troca de quadro. Reinicia a contagem quando alguém passa a tela à mão.
    effect((limpar) => {
      this.posicao();
      if (this.pausado() || this.total() < 2) return;
      const id = setTimeout(() => this.posicao.update((p) => p + 1), this.segundos() * 1000);
      limpar(() => clearTimeout(id));
    });
  }

  private formatar(opcoes: Intl.DateTimeFormatOptions): string {
    return this.agora().toLocaleString(this.preferencias().idioma, opcoes);
  }

  private async atualizar(): Promise<void> {
    try {
      const nova = await this.servico.tela();
      const antes = this.dados();
      // Dia novo: recarrega a página, para a TV não ficar meses em uma versão antiga do sistema.
      if (antes && antes.hoje !== nova.hoje) return location.reload();
      this.dados.set(nova);
      this.semRede.set(false);
      if (this.inicioFeito) return;
      this.inicioFeito = true;
      const i = this.quadros().findIndex((q) => q.painel === this.painel());
      if (i > 0) this.posicao.set(i);
    } catch {
      this.semRede.set(true);
    }
  }

  protected acordar(): void {
    this.parado.set(false);
    clearTimeout(this.relogioOcioso);
    this.relogioOcioso = setTimeout(() => this.parado.set(true), OCIOSO);
  }
  protected mudar(n: number): void {
    this.posicao.set(this.indice() + n);
  }
  protected irPara(i: number): void {
    this.posicao.set(i);
  }
  protected async telaCheia(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // O iPhone não deixa: a tela continua funcionando dentro do navegador.
    }
  }
  /** Pede para a TV não apagar a tela sozinha. Nem todo navegador aceita. */
  protected async manterAcesa(): Promise<void> {
    try {
      if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen');
    } catch {
      // Sem permissão ou com pouca bateria: vale o ajuste do próprio aparelho.
    }
  }
  protected async sair(): Promise<void> {
    if (document.fullscreenElement) await document.exitFullscreen();
    if (this.daTv) await this.sessao.sair();
    else await this.router.navigateByUrl('/paineis');
  }
}
