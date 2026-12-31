import { HttpClient } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  mdiBellOffOutline,
  mdiBellRing,
  mdiClose,
  mdiFullscreen,
  mdiPause,
  mdiPlay,
  mdiPlus,
  mdiRestart,
} from '@mdi/js';
import { Icone } from '../../shared/icone';
import { marcarAlarme, SEGUNDOS_DE_ALARME } from './alarme';
import { relogio } from './tempo';

/** Falta pouco: a tela muda de cor para a turma perceber. */
const RETA_FINAL = 60;

/** Bem menos que os 10 minutos, o menor prazo de sessão parada que a direção pode escolher. */
const SINAL = 4 * 60_000;

/** A contagem em tela cheia, feita para ser lida do fundo da sala. */
@Component({
  selector: 'cca-contagem',
  imports: [Icone, TranslocoDirective],
  host: { '(document:visibilitychange)': 'voltou()' },
  template: `
    <dialog
      #janela
      *transloco="let t"
      aria-labelledby="nome-contagem"
      (cancel)="$event.preventDefault()"
    >
      <div
        #tela
        class="tela"
        [class.final]="final()"
        [class.acabou]="acabou()"
        [class.tocando]="tocando()"
        [class.longo]="total() >= 3600"
      >
        <img class="aguia" src="marca/aguia.webp" alt="" />
        <img class="logo" src="marca/logo.webp" alt="CCA English School" />
        <div class="palco">
          <div class="relogio">
            <!-- O anel se esvazia com o tempo, com um ponto na frente. -->
            <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
              <circle class="onda" cx="100" cy="100" r="92" />
              <circle class="vidro" cx="100" cy="100" r="92" />
              <circle class="marcas" cx="100" cy="100" r="82" pathLength="240" />
              <circle class="trilho" cx="100" cy="100" r="92" />
              <circle
                class="resta"
                cx="100"
                cy="100"
                r="92"
                pathLength="100"
                [style.stroke-dashoffset]="100 - porcento()"
              />
              <g class="ponto" [style.transform]="'rotate(' + porcento() * 3.6 + 'deg)'">
                <circle cx="100" cy="8" r="5" />
              </g>
            </svg>
            <div class="centro">
              <h2 id="nome-contagem">{{ nome() || t('cronometro.titulo') }}</h2>
              <p class="tempo" role="timer" [attr.aria-label]="texto()">
                @for (sinal of texto(); track $index) {
                  <span [class.pontos]="sinal === ':'">{{ sinal }}</span>
                }
              </p>
              <p class="aviso" role="alert">
                @if (acabou()) {
                  <cca-icone [desenho]="icones.sino" />{{ t('cronometro.acabou') }}
                } @else if (pausado()) {
                  <cca-icone [desenho]="icones.pausar" />{{ t('cronometro.pausado') }}
                }
              </p>
              @if (correndo()) {
                <p class="termina">{{ t('cronometro.termina', { hora: hora() }) }}</p>
              }
            </div>
          </div>
        </div>
        <div class="botoes">
          <button type="button" (click)="mais()">
            <span class="bola"><cca-icone [desenho]="icones.mais" /></span
            >{{ t('cronometro.mais_um') }}
          </button>
          <button type="button" (click)="recomecar()">
            <span class="bola"><cca-icone [desenho]="icones.recomecar" /></span
            >{{ t('cronometro.recomecar') }}
          </button>
          @if (tocando()) {
            <button type="button" class="forte" (click)="calar()">
              <span class="bola"><cca-icone [desenho]="icones.calar" /></span
              >{{ t('cronometro.parar_alarme') }}
            </button>
          } @else if (!acabou()) {
            <button type="button" class="forte" autofocus (click)="alternar()">
              <span class="bola"
                ><cca-icone [desenho]="pausado() ? icones.seguir : icones.pausar" /></span
              >{{ t(pausado() ? 'cronometro.continuar' : 'cronometro.pausar') }}
            </button>
          }
          @if (podeTelaCheia) {
            <button type="button" (click)="telaCheia()">
              <span class="bola"><cca-icone [desenho]="icones.cheia" /></span
              >{{ t('cronometro.tela_cheia') }}
            </button>
          }
          <button type="button" (click)="fechar.emit()">
            <span class="bola"><cca-icone [desenho]="icones.fechar" /></span
            >{{ t('cronometro.fechar') }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styleUrl: './contagem.scss',
})
export class Contagem implements OnInit {
  readonly segundos = input.required<number>();
  readonly nome = input('');
  /** Já liberado pelo toque em "Iniciar": sem isso o navegador não deixa sair som. */
  readonly audio = input.required<AudioContext>();
  readonly fechar = output();

  protected readonly icones = {
    calar: mdiBellOffOutline,
    cheia: mdiFullscreen,
    fechar: mdiClose,
    mais: mdiPlus,
    pausar: mdiPause,
    recomecar: mdiRestart,
    seguir: mdiPlay,
    sino: mdiBellRing,
  };
  protected readonly podeTelaCheia = document.fullscreenEnabled;
  /** Vai para a tela cheia no lugar da página: no Safari, a página cobriria a contagem. */
  private readonly tela = viewChild.required<ElementRef<HTMLElement>>('tela');
  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');

  /** A hora em que acaba. Contar por ela, e não por batidas do relógio, não acumula atraso. */
  private readonly fim = signal(0);
  private readonly agora = signal(Date.now());
  /** Quanto faltava, em segundos, quando a pessoa pausou. */
  private readonly parado = signal<number | null>(null);
  private readonly calado = signal(false);
  /** Cresce com o "+1 minuto", para a barra continuar certa. */
  protected readonly total = signal(0);

  private readonly resta = computed(
    () => this.parado() ?? Math.max(0, (this.fim() - this.agora()) / 1000),
  );
  protected readonly texto = computed(() => relogio(this.resta()));
  /** Para a turma saber a que horas voltar. */
  protected readonly hora = computed(() =>
    new Date(this.fim()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
  );
  protected readonly porcento = computed(() =>
    this.total() ? Math.min(100, (this.resta() / this.total()) * 100) : 0,
  );
  protected readonly pausado = computed(() => this.parado() !== null);
  protected readonly acabou = computed(() => this.resta() === 0);
  protected readonly final = computed(
    () => !this.acabou() && this.resta() <= Math.min(RETA_FINAL, this.total() / 4),
  );
  protected readonly tocando = computed(
    () => this.acabou() && !this.calado() && this.agora() - this.fim() < SEGUNDOS_DE_ALARME * 1000,
  );
  protected readonly correndo = computed(() => !this.pausado() && !this.acabou());
  private cancelar?: () => void;
  private luz?: WakeLockSentinel;
  private fechado = false;

  constructor() {
    const batida = setInterval(() => this.agora.set(Date.now()), 200);
    afterNextRender(() => {
      this.janela().nativeElement.showModal();
      void this.telaCheia(true);
      void this.manterAcesa();
    });
    // Ninguém mexe no sistema durante a contagem: sem este sinal a sessão venceria no meio dela,
    // e a chamada ainda não salva iria junto. Pausado ou no fim, o prazo volta a correr.
    const http = inject(HttpClient);
    effect((limpar) => {
      if (!this.correndo()) return;
      const sinal = setInterval(
        () => http.get('/api/sessao').subscribe({ error: () => null }),
        SINAL,
      );
      limpar(() => clearInterval(sinal));
    });
    inject(DestroyRef).onDestroy(() => {
      this.fechado = true;
      clearInterval(batida);
      this.cancelar?.();
      void this.luz?.release().catch(() => undefined);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    });
  }

  /** Antes de desenhar: senão a tela nasceria no "Tempo esgotado!". */
  ngOnInit(): void {
    this.recomecar();
  }

  private contar(segundos: number): void {
    const agora = Date.now();
    this.agora.set(agora);
    this.fim.set(agora + segundos * 1000);
    this.parado.set(null);
    this.calado.set(false);
    this.cancelar?.();
    this.cancelar = marcarAlarme(this.audio(), segundos);
  }
  protected recomecar(): void {
    this.total.set(this.segundos());
    this.contar(this.segundos());
  }
  protected alternar(): void {
    const parado = this.parado();
    if (parado !== null) return this.contar(parado);
    // Lido na hora do toque: entre uma batida e outra o tempo já andou.
    this.agora.set(Date.now());
    if (this.acabou()) return;
    this.parado.set(this.resta());
    this.cancelar?.();
  }
  protected mais(): void {
    const parado = this.parado();
    if (this.acabou()) this.total.set(60);
    else this.total.update((t) => t + 60);
    if (parado !== null) this.parado.set(parado + 60);
    else this.contar(this.resta() + 60);
  }
  protected calar(): void {
    this.calado.set(true);
    this.cancelar?.();
  }

  protected async telaCheia(soEntrar = false): Promise<void> {
    try {
      if (!document.fullscreenElement) await this.tela().nativeElement.requestFullscreen();
      else if (!soEntrar) await document.exitFullscreen();
      if (this.fechado && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      // O iPhone não deixa: a contagem ocupa a página inteira do mesmo jeito.
    }
  }
  /** O navegador solta a tela acesa e pode parar o som quando a página sai da frente. */
  protected voltou(): void {
    if (document.visibilityState !== 'visible') return;
    this.agora.set(Date.now());
    void this.audio()
      .resume()
      .catch(() => undefined);
    void this.manterAcesa();
  }
  private async manterAcesa(): Promise<void> {
    try {
      const luz = await navigator.wakeLock?.request('screen');
      if (this.fechado) await luz?.release();
      else this.luz = luz;
    } catch {
      // Sem permissão ou com pouca bateria: vale o ajuste do próprio aparelho.
    }
  }
}
