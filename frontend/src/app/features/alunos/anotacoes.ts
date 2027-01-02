import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { DataLocalPipe } from '../../shared/formatos';
import { AlunosService } from './alunos.service';
import { Anotacao, Anotacoes } from './anotacoes-modelos';
import { DadosAnotacao, JanelaAnotacao } from './janela-anotacao';

/** Observações internas sobre o aluno, das mais novas para as mais antigas. */
@Component({
  selector: 'cca-anotacoes',
  imports: [DataLocalPipe, Estado, MatButtonModule, TranslocoDirective],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-anotacoes" *transloco="let t">
      <div class="topo">
        <div>
          <h2 id="titulo-anotacoes">{{ t('anotacoes.titulo') }}</h2>
          <p class="suave">{{ t('anotacoes.interno') }}</p>
        </div>
        @if (dados()?.podeEscrever) {
          <button mat-stroked-button (click)="escrever()">{{ t('anotacoes.escrever') }}</button>
        }
      </div>
      @if (dados(); as d) {
        <ul class="itens">
          @for (x of d.lista; track x.id) {
            <li>
              <span class="anotacao">
                <span class="texto">{{ x.texto }}</span>
                <span class="suave"
                  >{{ x.por }} · {{ x.em | dataLocal }}
                  @if (x.editadaEm) {
                    · {{ t('anotacoes.editada', { data: x.editadaEm | dataLocal }) }}
                  }
                </span>
              </span>
              @if (x.podeEditar || x.podeExcluir) {
                <span class="acoes">
                  @if (x.podeEditar) {
                    <button
                      mat-stroked-button
                      (click)="escrever(x)"
                      [attr.aria-label]="t('anotacoes.editar') + ': ' + (x.em | dataLocal)"
                    >
                      {{ t('livros.editar') }}
                    </button>
                  }
                  @if (x.podeExcluir) {
                    <button
                      mat-stroked-button
                      [disabled]="ocupado()"
                      (click)="excluir(x)"
                      [attr.aria-label]="t('anotacoes.excluir') + ': ' + (x.em | dataLocal)"
                    >
                      {{ t('anotacoes.excluir') }}
                    </button>
                  }
                </span>
              }
            </li>
          } @empty {
            <li class="suave">{{ t('anotacoes.nenhuma') }}</li>
          }
        </ul>
      } @else if (pagina.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      }
    </section>
  `,
  styles: `
    .anotacao {
      flex: 1 1 260px;
      min-width: 0;
    }
    .texto {
      display: block;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class ListaAnotacoes {
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  readonly alunoId = input.required<number>();
  readonly nome = input.required<string>();

  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => this.alunoId(),
    loader: ({ params }) => this.servico.anotacoes(params),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected async escrever(anotacao?: Anotacao): Promise<void> {
    const ref = this.janela.open<JanelaAnotacao, DadosAnotacao, Anotacoes>(JanelaAnotacao, {
      data: { alunoId: this.alunoId(), nome: this.nome(), anotacao },
      width: '560px',
      maxWidth: '95vw',
      // Um toque fora da janela não pode apagar o texto.
      disableClose: true,
    });
    const novas = await firstValueFrom(ref.afterClosed());
    if (!novas) return;
    this.pagina.set(novas);
    this.avisos.sucesso('anotacoes.salva');
  }

  protected async excluir(x: Anotacao): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'anotacoes.excluir_titulo',
      texto: 'anotacoes.excluir_texto',
      confirmar: 'anotacoes.excluir',
    });
    if (!ok) return;
    this.ocupado.set(true);
    try {
      this.pagina.set(await this.servico.excluirAnotacao(this.alunoId(), x.id));
      this.avisos.sucesso('anotacoes.excluida');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
