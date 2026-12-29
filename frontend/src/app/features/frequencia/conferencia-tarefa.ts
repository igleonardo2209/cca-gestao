import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Avatar } from '../../shared/avatar';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { FrequenciaService } from './frequencia.service';
import { Entrega, ENTREGAS, TarefaAnterior, TOM_ENTREGA } from './tarefas';
import { TextoTarefa } from './texto-tarefa';

/** Quem fez a tarefa passada na aula anterior. Salva à parte, sem mexer na chamada em andamento. */
@Component({
  selector: 'cca-conferencia-tarefa',
  imports: [Avatar, DataLocalPipe, Etiqueta, MatButtonModule, TextoTarefa, TranslocoDirective],
  template: `
    <section
      class="cartao pilha"
      id="tarefa"
      tabindex="-1"
      aria-labelledby="titulo-tarefa"
      *transloco="let t"
    >
      <div>
        <h2 id="titulo-tarefa">{{ t('tarefas.conferir') }}</h2>
        <p class="suave">{{ t('tarefas.passada_em', { data: tarefa().data | dataLocal }) }}</p>
      </div>
      <cca-texto-tarefa
        [texto]="tarefa().texto"
        [unidade]="tarefa().unidade"
        [paginas]="tarefa().paginas"
      />
      @if (tarefa().podeConferir) {
        <p class="suave">{{ t('tarefas.ajuda') }}</p>
        <div>
          <button mat-stroked-button type="button" (click)="todosFizeram()">
            {{ t('tarefas.todos') }}
          </button>
        </div>
      }
      <div class="itens">
        @for (a of tarefa().alunos; track a.id) {
          <div class="aluno" role="group" [attr.aria-labelledby]="'tarefa-' + a.id">
            <span class="pessoa">
              <cca-avatar [nome]="a.nome" dono="alunos" [id]="a.id" [foto]="a.foto" />
              <span>
                <strong [id]="'tarefa-' + a.id">{{ a.nome }}</strong>
                @if (a.faltou) {
                  <span class="suave">{{ t('tarefas.faltou') }}</span>
                }
              </span>
            </span>
            @if (tarefa().podeConferir) {
              <div class="opcoes">
                @for (s of opcoes; track s) {
                  <button
                    type="button"
                    class="opcao"
                    [class]="s"
                    [attr.aria-pressed]="marcas()[a.id] === s"
                    (click)="marcar(a.id, s)"
                  >
                    {{ t('tarefas.' + s) }}
                  </button>
                }
              </div>
            } @else if (marcas()[a.id]; as s) {
              <cca-etiqueta [tom]="tom[s]">{{ t('tarefas.' + s) }}</cca-etiqueta>
            } @else {
              <span class="suave">{{ t('tarefas.sem_marca') }}</span>
            }
          </div>
        }
      </div>
      @if (tarefa().podeConferir) {
        <div class="acoes">
          <button mat-flat-button type="button" [disabled]="ocupado()" (click)="salvar()">
            {{ t('tarefas.salvar') }}
          </button>
        </div>
      }
    </section>
  `,
  styles: `
    .aluno {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      align-items: center;
      justify-content: space-between;
      padding: 10px 0;
      border-top: 1px solid var(--linha);
    }
    .aluno strong {
      overflow-wrap: anywhere;
    }
    .opcoes {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .opcao {
      justify-content: center;
      min-height: 44px;
      padding: 0 14px;
      border: 1px solid var(--contorno);
      border-radius: 8px;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 0.9375rem;
      cursor: pointer;
    }
    .opcao[aria-pressed='true'] {
      font-weight: 600;
      color: var(--cor);
      border-color: var(--cor);
      box-shadow: inset 0 0 0 1px var(--cor);
    }
    .FEZ {
      --cor: var(--sucesso);
    }
    .PARTE {
      --cor: var(--aviso);
    }
    .NAO_FEZ {
      --cor: var(--erro);
    }
    @media (max-width: 767px) {
      .opcoes {
        width: 100%;
      }
      .opcao {
        flex: 1 1 auto;
        padding: 0 8px;
      }
    }
  `,
})
export class ConferenciaTarefa {
  private readonly servico = inject(FrequenciaService);
  private readonly avisos = inject(AvisosService);
  readonly turmaId = input.required<number>();
  /** Dia da aula em que se confere. */
  readonly data = input.required<string>();
  readonly tarefa = input.required<TarefaAnterior>();

  protected readonly opcoes = ENTREGAS;
  protected readonly tom = TOM_ENTREGA;
  protected readonly ocupado = signal(false);
  protected readonly marcas = signal<Record<number, Entrega | null>>({});
  /** Há marcação ainda não salva. */
  readonly mudou = signal(false);
  private readonly chave = computed(() => `${this.turmaId()} ${this.data()} ${this.tarefa().data}`);
  private mostrada = '';

  constructor() {
    effect(() => {
      const t = this.tarefa();
      const chave = this.chave();
      // Salvar a chamada atualiza a página: o que está sendo marcado aqui continua.
      if (untracked(this.mudou) && chave === this.mostrada) return;
      this.mostrada = chave;
      this.marcas.set(Object.fromEntries(t.alunos.map((a) => [a.id, a.situacao])));
      this.mudou.set(false);
    });
  }

  /** Tocar de novo na mesma opção desmarca. */
  protected marcar(id: number, s: Entrega): void {
    this.marcas.update((m) => ({ ...m, [id]: m[id] === s ? null : s }));
    this.mudou.set(true);
  }
  protected todosFizeram(): void {
    this.marcas.update((m) => ({
      ...m,
      ...Object.fromEntries(
        this.tarefa()
          .alunos.filter((a) => !a.faltou)
          .map((a) => [a.id, 'FEZ' as const]),
      ),
    }));
    this.mudou.set(true);
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    const marcas = this.marcas();
    try {
      await this.servico.conferirTarefa(this.turmaId(), this.data(), {
        origem: this.tarefa().data,
        entregas: this.tarefa().alunos.flatMap(({ id }) => {
          const situacao = marcas[id];
          return situacao ? [{ alunoId: id, situacao }] : [];
        }),
      });
      if (this.marcas() === marcas) this.mudou.set(false);
      this.avisos.sucesso('tarefas.salva');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
