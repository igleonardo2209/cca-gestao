import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { SessaoService } from '../../core/sessao.service';
import { Avatar } from '../../shared/avatar';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { simplificar } from '../../shared/formatos';
import { GrupoMural, GRUPOS_MURAL, Mural, PessoaMural } from './modelos';

interface Secao {
  id: string;
  /** Chave de tradução ou, na turma, o próprio nome. */
  titulo?: string;
  nome?: string;
  emoji?: string;
  pessoas: PessoaMural[];
}

/** As pessoas ativas da escola, com foto: equipe por função e alunos por turma. */
@Component({
  imports: [
    Avatar,
    CabecalhoPagina,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.mural')" [descricao]="t('mural.descricao')">
        <button
          class="nao-imprime"
          mat-stroked-button
          type="button"
          [disabled]="!secoes().length"
          (click)="imprimir()"
        >
          {{ t('mural.imprimir') }}
        </button>
      </cca-cabecalho-pagina>
      @if (dados.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (dados.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="dados.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <div class="filtros nao-imprime">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('mural.mostrar') }}</mat-label>
            <select matNativeControl #g (change)="mudarGrupo($any(g.value))">
              <option value="">{{ t('mural.todos') }}</option>
              @for (x of grupos(); track x) {
                <option [value]="x" [selected]="x === grupo()">{{ t('mural.' + x) }}</option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('mural.turma') }}</mat-label>
            <select matNativeControl #x (change)="mudarTurma(+x.value)">
              <option value="0">{{ t('mural.todas') }}</option>
              @for (y of turmas(); track y.id) {
                <option [value]="y.id" [selected]="y.id === turma()">
                  {{ y.emoji }} {{ y.nome }}
                </option>
              }
            </select>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ t('mural.buscar') }}</mat-label>
            <input matInput type="search" #b [value]="busca()" (input)="busca.set(b.value)" />
          </mat-form-field>
          <label class="opcao"
            ><input type="checkbox" #s [checked]="semFoto()" (change)="semFoto.set(s.checked)" />{{
              t('mural.sem_foto')
            }}</label
          >
        </div>
        <p class="so-leitor" role="status">{{ t('tabela.resultados', { total: total() }) }}</p>
        @for (s of secoes(); track s.id) {
          <section class="cartao pilha">
            <h2>
              @if (s.emoji) {
                <span aria-hidden="true">{{ s.emoji }}</span>
              }
              {{ s.nome ?? t(s.titulo!) }}
              <small class="suave">{{ s.pessoas.length }}</small>
            </h2>
            <ul>
              @for (p of s.pessoas; track p.dono + p.id) {
                <li>
                  @if (ficha(p); as rota) {
                    <a [routerLink]="rota"
                      ><cca-avatar
                        [nome]="p.nome"
                        [dono]="p.dono"
                        [id]="p.id"
                        [foto]="p.foto"
                        [lado]="104"
                      />
                      <strong>{{ p.nome }}</strong>
                      @if (legenda(p, s); as l) {
                        <small class="suave">{{ l.chave ? t(l.chave) : l.texto }}</small>
                      }
                    </a>
                  } @else {
                    <div>
                      <cca-avatar
                        [nome]="p.nome"
                        [dono]="p.dono"
                        [id]="p.id"
                        [foto]="p.foto"
                        [lado]="104"
                      />
                      <strong>{{ p.nome }}</strong>
                      @if (legenda(p, s); as l) {
                        <small class="suave">{{ l.chave ? t(l.chave) : l.texto }}</small>
                      }
                    </div>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty {
          <cca-estado tipo="vazio" [mensagem]="t('mural.ninguem')" />
        }
      }
    </ng-container>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 136px), 1fr));
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li > * {
      display: grid;
      justify-items: center;
      align-content: start;
      gap: 6px;
      height: 100%;
      box-sizing: border-box;
      padding: 14px 8px;
      border: 1px solid var(--linha);
      border-radius: 14px;
      text-align: center;
      line-height: 1.3;
      color: inherit;
      text-decoration: none;
      overflow-wrap: anywhere;
    }
    a:hover {
      border-color: var(--primaria);
      background: var(--realce);
    }
    small {
      font-size: 0.8125rem;
      font-weight: 400;
    }
    .opcao {
      align-self: center;
    }
    @media print {
      ul {
        grid-template-columns: repeat(5, 1fr);
      }
      li {
        break-inside: avoid;
      }
      h2 {
        break-after: avoid;
      }
    }
  `,
})
export class PaginaMural {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);
  /** Vem do endereço, quando se chega pela página da turma. */
  readonly turmaInicial = input<string>(undefined, { alias: 'turma' });
  protected readonly turma = linkedSignal(() => Number(this.turmaInicial() ?? 0));
  protected readonly grupo = signal<GrupoMural | ''>('');
  protected readonly busca = signal('');
  protected readonly semFoto = signal(false);

  protected readonly dados = resource({
    loader: () => firstValueFrom(this.http.get<Mural>('/api/mural')),
  });
  private readonly pessoas = computed(() =>
    this.dados.hasValue() ? this.dados.value().pessoas : [],
  );
  protected readonly turmas = computed(() =>
    this.dados.hasValue() ? this.dados.value().turmas : [],
  );
  protected readonly grupos = computed(() =>
    GRUPOS_MURAL.filter((g) => this.pessoas().some((p) => p.grupo === g)),
  );
  protected readonly secoes = computed<Secao[]>(() => {
    const termo = simplificar(this.busca()).trim();
    const pessoas = this.pessoas().filter(
      (p) =>
        (!this.grupo() || p.grupo === this.grupo()) &&
        (!this.semFoto() || !p.foto) &&
        simplificar(p.nome).includes(termo),
    );
    const daTurma = (id: number) => pessoas.filter((p) => p.turmaIds.includes(id));
    const escolhida = this.turmas().find((x) => x.id === this.turma());
    const secoes: Secao[] = escolhida
      ? // A turma escolhida mostra o professor primeiro, junto dos alunos.
        [
          {
            ...escolhida,
            id: `t${escolhida.id}`,
            pessoas: daTurma(escolhida.id).sort(
              (a, b) => Number(b.grupo === 'PROFESSOR') - Number(a.grupo === 'PROFESSOR'),
            ),
          },
        ]
      : [
          ...GRUPOS_MURAL.filter((g) => g !== 'ALUNO').map((g) => ({
            id: g,
            titulo: `mural.${g}`,
            pessoas: pessoas.filter((p) => p.grupo === g),
          })),
          ...this.turmas().map((x) => ({
            ...x,
            id: `t${x.id}`,
            pessoas: daTurma(x.id).filter((p) => p.grupo === 'ALUNO'),
          })),
          {
            id: 'sem-turma',
            titulo: 'mural.sem_turma',
            pessoas: pessoas.filter((p) => p.grupo === 'ALUNO' && !p.turmaIds.length),
          },
        ];
    return secoes.filter((s) => s.pessoas.length);
  });
  protected readonly total = computed(
    () => new Set(this.secoes().flatMap((s) => s.pessoas.map((p) => p.dono + p.id))).size,
  );

  /** Direção, coordenação e secretaria não são de uma turma: escolher uma coisa desfaz a outra. */
  protected mudarGrupo(g: GrupoMural | ''): void {
    this.grupo.set(g);
    if (g && g !== 'ALUNO' && g !== 'PROFESSOR') this.turma.set(0);
  }
  protected mudarTurma(id: number): void {
    this.turma.set(id);
    if (id && this.grupo() !== 'ALUNO' && this.grupo() !== 'PROFESSOR') this.grupo.set('');
  }
  protected legenda(p: PessoaMural, s: Secao): { chave?: string; texto?: string } | null {
    // Dentro da turma, o que importa é saber quem é o professor.
    if (s.nome) return p.grupo === 'PROFESSOR' ? { chave: 'mural.professor' } : null;
    return p.detalhe ? { texto: p.detalhe } : null;
  }
  protected ficha(p: PessoaMural): (string | number)[] | null {
    const modulo =
      p.grupo === 'ALUNO' ? 'alunos' : p.grupo === 'PROFESSOR' ? 'professores' : 'funcionarios';
    return this.sessao.pode(`${modulo}:ver`) ? [`/${modulo}`, p.id] : null;
  }
  protected imprimir(): void {
    window.print();
  }
}
