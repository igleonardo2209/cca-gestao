import { buscar, palavras } from '../shared/buscar';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiClose, mdiMagnify } from '@mdi/js';
import { AvisosService } from '../core/avisos.service';
import { SessaoService } from '../core/sessao.service';
import { AlunosService } from '../features/alunos/alunos.service';
import { ComunicadosService } from '../features/comunicados/comunicados.service';
import { TurmasService } from '../features/turmas/turmas.service';
import { simplificar } from '../shared/formatos';
import { Icone } from '../shared/icone';

interface Achado {
  texto: string;
  detalhe: string;
  palavras?: string[];
  rota: (string | number)[];
}
interface Grupo {
  id: 'alunos' | 'turmas' | 'comunicados';
  itens: Achado[];
}
const POR_GRUPO = 5;

/** Busca do topo. Só procura no que o cargo pode ver: as listas são as mesmas das telas. */
@Component({
  selector: 'cca-busca-geral',
  imports: [Icone, MatAutocompleteModule, MatButtonModule, TranslocoDirective],
  host: { '[class.aberta]': 'aberta()' },
  template: `
    <ng-container *transloco="let t">
      <button
        mat-icon-button
        type="button"
        class="lupa"
        [attr.aria-label]="t('busca_geral.abrir')"
        [attr.aria-expanded]="aberta()"
        (click)="abrir()"
      >
        <cca-icone [desenho]="icones.lupa" />
      </button>
      <div class="campo" role="search" matAutocompleteOrigin #origem="matAutocompleteOrigin">
        <cca-icone [desenho]="icones.lupa" />
        <input
          #campo
          type="text"
          enterkeyhint="search"
          autocomplete="off"
          [attr.aria-label]="t('busca_geral.rotulo')"
          [placeholder]="t('busca_geral.dica')"
          [value]="termo()"
          [matAutocomplete]="lista"
          [matAutocompleteConnectedTo]="origem"
          (focus)="carregar()"
          (input)="termo.set(campo.value)"
        />
        <button
          mat-icon-button
          type="button"
          class="fechar"
          [attr.aria-label]="t('busca_geral.fechar')"
          (click)="aberta.set(false); termo.set('')"
        >
          <cca-icone [desenho]="icones.fechar" />
        </button>
      </div>
      <mat-autocomplete
        #lista="matAutocomplete"
        autoActiveFirstOption
        [aria-label]="t('busca_geral.rotulo')"
        [displayWith]="vazio"
        (optionSelected)="ir($event)"
      >
        @for (g of achados(); track g.id) {
          <mat-optgroup [label]="t('busca_geral.' + g.id)">
            @for (a of g.itens; track a.rota.join('/')) {
              <mat-option [value]="a">
                <strong>{{ a.texto }}</strong><span class="suave detalhe">{{ a.detalhe }}</span>
              </mat-option>
            }
          </mat-optgroup>
        }
        @if (dados() && procura() && !achados().length) {
          <mat-option disabled>{{ t('busca_geral.nada', { termo: termo() }) }}</mat-option>
        }
      </mat-autocomplete>
    </ng-container>
  `,
  styles: `
    :host {
      flex: 0 1 440px;
      min-width: 0;
      margin-left: 12px;
    }
    .campo {
      display: flex;
      gap: 12px;
      align-items: center;
      height: 44px;
      padding: 0 14px;
      border: 1px solid var(--linha);
      border-radius: 10px;
      background: var(--realce);
      color: var(--suave);
    }
    .campo:focus-within {
      outline: 2px solid var(--primaria);
      outline-offset: 0;
    }
    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0;
      border: 0;
      outline: none;
      background: none;
      color: var(--texto);
      font: inherit;
      text-overflow: ellipsis;
    }
    input::placeholder {
      color: var(--suave);
      opacity: 1;
    }
    .detalhe {
      margin-left: 10px;
      font-size: 0.875rem;
    }
    .lupa,
    .fechar {
      display: none;
    }
    @media (max-width: 767px) {
      :host {
        flex: none;
        margin: 0;
      }
      .lupa {
        display: inline-block;
      }
      .campo {
        display: none;
      }
      /* No celular, o campo cobre o topo enquanto está em uso. */
      :host(.aberta) .campo {
        display: flex;
        position: fixed;
        inset: 0 0 auto;
        z-index: 80;
        height: 72px;
        border-width: 0 0 1px;
        border-radius: 0;
        background: var(--superficie);
      }
      .fechar {
        display: inline-block;
      }
    }
  `,
})
export class BuscaGeral {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly alunos = inject(AlunosService);
  private readonly turmas = inject(TurmasService);
  private readonly comunicados = inject(ComunicadosService);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly painel = viewChild.required(MatAutocompleteTrigger);

  protected readonly icones = { lupa: mdiMagnify, fechar: mdiClose };
  protected readonly aberta = signal(false);
  protected readonly termo = signal('');
  protected readonly dados = signal<Grupo[] | null>(null);
  protected readonly procura = computed(() => {
    const t = simplificar(this.termo()).trim();
    return t.length > 1 ? t : '';
  });
  protected readonly achados = computed(() => {
    const termo = this.procura();
    if (!termo) return [];
    const grupos = this.dados() ?? [];
    // Todos os grupos juntos: um nome achado em um deles dispensa os outros campos nos demais.
    const achados = buscar(
      grupos.flatMap((g) => g.itens),
      termo,
      (a) => a.texto,
      (a) => [a.detalhe, ...(a.palavras ?? [])],
    );
    return grupos
      .map((g) => ({ ...g, itens: achados.filter((a) => g.itens.includes(a)).slice(0, POR_GRUPO) }))
      .filter((g) => g.itens.length);
  });
  protected readonly vazio = () => '';

  protected abrir(): void {
    this.aberta.set(true);
    // O campo só existe para o foco depois de aparecer.
    setTimeout(() => this.campo().nativeElement.focus());
  }

  /** Lê de novo a cada uso, para achar o que acabou de ser cadastrado. */
  protected async carregar(): Promise<void> {
    const se = <T>(p: string, ler: () => Promise<T[]>) =>
      this.sessao.pode(p) ? ler() : Promise.resolve([]);
    try {
      const [alunos, turmas, comunicados] = await Promise.all([
        se('alunos:ver', this.alunos.listar),
        se('turmas:ver', this.turmas.listar),
        se('comunicados:ver', this.comunicados.listar),
      ]);
      this.dados.set([
        {
          id: 'alunos',
          itens: alunos.map((a) => ({ texto: a.nome, detalhe: a.codigo, rota: ['/alunos', a.id] })),
        },
        {
          id: 'turmas',
          itens: turmas.map((x) => ({ texto: x.nome, detalhe: x.livro, rota: ['/turmas', x.id] })),
        },
        {
          id: 'comunicados',
          itens: comunicados.map((c) => ({
            texto: c.titulo,
            detalhe: c.por,
            palavras: palavras(c.titulo),
            rota: ['/comunicados', c.id],
          })),
        },
      ]);
    } catch (e) {
      this.avisos.erro(e);
    }
  }

  protected ir({ option }: MatAutocompleteSelectedEvent): void {
    const { rota } = option.value as Achado;
    this.termo.set('');
    this.aberta.set(false);
    this.painel().closePanel();
    void this.router.navigate(rota);
  }
}
