import { HttpClient } from '@angular/common/http';
import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
  MatAutocompleteTrigger,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiClose, mdiMagnify } from '@mdi/js';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../core/avisos.service';
import { Achado, GrupoAchado } from '../core/modelos';
import { simplificar } from '../shared/formatos';
import { Icone } from '../shared/icone';

/** Tempo sem digitar antes de perguntar ao servidor. */
const ESPERA = 200;

/** Busca do topo. Quem procura é o servidor, só no que a pessoa pode ver. */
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
          (input)="digitar(campo.value)"
        />
        <button
          mat-icon-button
          type="button"
          class="fechar"
          [attr.aria-label]="t('busca_geral.fechar')"
          (click)="aberta.set(false); digitar('')"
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
        @if (nada()) {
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
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly painel = viewChild.required(MatAutocompleteTrigger);

  protected readonly icones = { lupa: mdiMagnify, fechar: mdiClose };
  protected readonly aberta = signal(false);
  protected readonly termo = signal('');
  /** O que o servidor respondeu ao último termo; nulo enquanto não houver resposta. */
  private readonly resposta = signal<GrupoAchado[] | null>(null);
  protected readonly achados = computed(() => this.resposta() ?? []);
  protected readonly nada = computed(() => this.resposta()?.length === 0);
  private espera?: ReturnType<typeof setTimeout>;
  private pedido = 0;
  protected readonly vazio = () => '';

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
  }

  protected abrir(): void {
    this.aberta.set(true);
    // O campo só existe para o foco depois de aparecer.
    setTimeout(() => this.campo().nativeElement.focus());
  }

  /** Espera a pessoa parar de digitar. Só a resposta do último termo aparece. */
  protected digitar(termo: string): void {
    this.termo.set(termo);
    clearTimeout(this.espera);
    const este = ++this.pedido;
    if (simplificar(termo).trim().length < 2) {
      this.resposta.set(null);
      return;
    }
    this.espera = setTimeout(() => void this.procurar(termo, este), ESPERA);
  }

  /** O termo vai no corpo: costuma ser nome de aluno, e endereços ficam em registros. */
  private async procurar(termo: string, este: number): Promise<void> {
    try {
      const r = await firstValueFrom(this.http.post<GrupoAchado[]>('/api/busca', { termo }));
      if (este === this.pedido) this.resposta.set(r);
    } catch (e) {
      if (este === this.pedido) this.avisos.erro(e);
    }
  }

  protected ir({ option }: MatAutocompleteSelectedEvent): void {
    const { rota } = option.value as Achado;
    this.digitar('');
    this.aberta.set(false);
    this.painel().closePanel();
    void this.router.navigate(rota);
  }
}
