import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { mdiChevronRight, mdiMagnify } from '@mdi/js';
import { firstValueFrom } from 'rxjs';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { FiltroRapido, OpcaoFiltro } from '../../shared/filtro-rapido';
import { Icone } from '../../shared/icone';
import { TutorialService } from '../tutorial/tutorial';
import { Grupo, GRUPOS, perguntasPara } from './perguntas';
import { procurar } from './procurar';

type Textos = Record<string, { pergunta: string; dica: string; palavras: string }>;

/** Dúvidas frequentes: o caminho de cada tarefa, com pesquisa pelo que a pessoa escrever. */
@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    FiltroRapido,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './duvidas.html',
  styleUrl: './duvidas.scss',
})
export class Duvidas {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly transloco = inject(TranslocoService);
  protected readonly tutorial = inject(TutorialService);
  protected readonly icones = { lupa: mdiMagnify, seta: mdiChevronRight };

  protected readonly busca = signal('');
  private readonly escolhido = signal<Grupo | null>(null);

  protected readonly textos = resource({
    params: () => this.preferencias.atual().idioma,
    loader: ({ params }) => firstValueFrom(this.http.get<Textos>(`ajuda/${params}.json`)),
  });

  private readonly minhas = computed(() => {
    const s = this.sessao.atual();
    return s ? perguntasPara(s.permissoes, s.cargo) : [];
  });
  protected readonly grupos = computed(() =>
    GRUPOS.map((id) => ({ id, n: this.minhas().filter((p) => p.grupo === id).length })).filter(
      (g) => g.n,
    ),
  );
  protected readonly procurando = computed(() => !!this.busca().trim());
  /** Pesquisar olha todos os assuntos, então nenhum fica marcado. */
  protected readonly grupo = computed(() =>
    this.procurando() ? '' : (this.escolhido() ?? this.grupos()[0]?.id ?? ''),
  );
  protected readonly lista = computed(() => {
    const textos = this.textos.hasValue() ? this.textos.value() : {};
    if (!this.procurando()) return this.minhas().filter((p) => p.grupo === this.grupo());
    return procurar(this.minhas(), this.busca(), (p) => ({
      ...textos[p.id],
      caminho: p.caminho.map((c) => this.transloco.translate(this.chave(c))),
    }));
  });

  protected chave(passo: string): string {
    return passo.startsWith('#') ? `duvidas.p_${passo.slice(1)}` : passo;
  }

  protected escolher(id: string): void {
    this.busca.set('');
    this.escolhido.set(id as Grupo);
  }

  protected assuntos(t: (chave: string) => string): OpcaoFiltro[] {
    return this.grupos().map((g) => ({ ...g, rotulo: t(`duvidas.g_${g.id}`) }));
  }
}
