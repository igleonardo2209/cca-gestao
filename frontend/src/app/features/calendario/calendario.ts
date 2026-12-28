import { Component, computed, inject, input, linkedSignal, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { dataValida, hojeIso, somarDias } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Dia } from '../planejamento/dia';
import { TurmasService } from '../turmas/turmas.service';
import { ICONE_TIPO } from './aparencia';
import { BlocoEvento } from './bloco-evento';
import { CalendarioService } from './calendario.service';
import {
  Evento,
  intervalo,
  porDia,
  semAula,
  somarMeses,
  TODOS_TIPOS,
  Visao,
  VISOES,
} from './modelos';

/** Calendário da escola. Visão, data e filtros ficam no endereço. */
@Component({
  imports: [
    BlocoEvento,
    CabecalhoPagina,
    Dia,
    Estado,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './calendario.html',
  styleUrl: './calendario.scss',
})
export class Calendario {
  private readonly servico = inject(CalendarioService);
  private readonly turmasServico = inject(TurmasService);
  private readonly router = inject(Router);
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly podeEditar = inject(SessaoService).pode('calendario:editar');
  readonly visao = input<string>();
  readonly data = input<string>();
  readonly idioma = input<string>();
  readonly turma = input<string>();
  readonly tipo = input<string>();

  protected readonly icones = { antes: mdiChevronLeft, depois: mdiChevronRight };
  protected readonly iconeDe = ICONE_TIPO;
  protected readonly visoes = VISOES;
  protected readonly tipos = TODOS_TIPOS;
  protected readonly semAula = semAula;
  /** Quantos eventos cabem no quadro do dia, no mês. */
  protected readonly cabem = 3;
  protected readonly hoje = hojeIso();
  protected readonly vista = computed((): Visao => VISOES.find((v) => v === this.visao()) ?? 'mes');
  protected readonly dia = computed(() => {
    const d = this.data();
    return d && dataValida(d) ? d : this.hoje;
  });
  protected readonly faixa = computed(() => intervalo(this.vista(), this.dia()));

  protected readonly turmas = resource({
    loader: async () => (await this.turmasServico.listar()).filter((t) => t.situacao === 'ATIVA'),
  });
  protected readonly listaTurmas = computed(() =>
    this.turmas.hasValue() ? this.turmas.value() : [],
  );
  protected readonly idiomas = computed(() => [
    ...new Set(this.listaTurmas().map((t) => t.idioma)),
  ]);
  protected readonly pagina = resource({
    params: () => this.faixa(),
    loader: ({ params }) => this.servico.listar(params.de, params.ate),
  });
  /** Ao mudar de mês, os eventos anteriores ficam até os novos chegarem. */
  private readonly eventos = linkedSignal<Evento[] | undefined, Evento[] | undefined>({
    source: () => (this.pagina.hasValue() ? this.pagina.value() : undefined),
    computation: (novos, antes) => novos ?? antes?.value,
  });
  protected readonly carregado = computed(() => !!this.eventos());
  /** Escolher uma turma ou idioma não esconde os eventos de toda a escola, que valem para ela também. */
  private readonly filtrados = computed(() =>
    (this.eventos() ?? []).filter(
      (e) =>
        (!this.tipo() || e.tipo === this.tipo()) &&
        (e.geral ||
          e.turmas.some(
            (t) =>
              (!this.turma() || t.id === Number(this.turma())) &&
              (!this.idioma() || t.idioma === this.idioma()),
          )),
    ),
  );
  protected readonly dias = computed(() =>
    porDia(this.filtrados(), this.faixa().de, this.faixa().ate, this.dia()),
  );
  protected readonly semanas = computed(() =>
    Array.from({ length: this.dias().length / 7 }, (_, i) => this.dias().slice(i * 7, i * 7 + 7)),
  );
  /** Só os dias do mês com algum evento: a lista e, no celular, o que vem abaixo do mês. */
  protected readonly comEventos = computed(() =>
    this.dias().filter((d) => d.eventos.length && (d.noMes || this.vista() !== 'mes')),
  );
  protected readonly filtrado = computed(() => !!(this.idioma() || this.turma() || this.tipo()));

  private readonly texto = (data: string, opcoes: Intl.DateTimeFormatOptions): string =>
    new Date(`${data}T00:00:00Z`).toLocaleDateString(this.preferencias().idioma, {
      ...opcoes,
      timeZone: 'UTC',
    });
  protected readonly titulo = computed(() => {
    const { de, ate } = this.faixa();
    const t =
      this.vista() === 'dia'
        ? this.porExtenso(de)
        : this.vista() === 'semana'
          ? `${this.texto(de, { day: 'numeric', month: 'short' })} – ${this.texto(ate, { day: 'numeric', month: 'short', year: 'numeric' })}`
          : this.texto(this.dia(), { month: 'long', year: 'numeric' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  });
  protected readonly diasDaSemana = computed(() =>
    // 2024 começou numa segunda-feira.
    Array.from({ length: 7 }, (_, i) => ({
      curto: this.texto(`2024-01-0${i + 1}`, { weekday: 'short' }).replace('.', ''),
      longo: this.texto(`2024-01-0${i + 1}`, { weekday: 'long' }),
    })),
  );
  protected porExtenso(data: string): string {
    return this.texto(data, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  protected readonly numero = (data: string) => Number(data.slice(8));

  protected mudar(n: 1 | -1): void {
    const passo = { dia: 1, semana: 7 }[this.vista() as 'dia' | 'semana'];
    this.filtrar({ data: passo ? somarDias(this.dia(), n * passo) : somarMeses(this.dia(), n) });
  }
  protected filtrar(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
