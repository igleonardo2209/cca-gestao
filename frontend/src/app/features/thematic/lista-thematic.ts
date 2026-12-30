import { Component, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { Dia } from '../planejamento/dia';
import { DadosJanelaThematic, JanelaThematic } from './janela-thematic';
import { ThematicClass } from './modelos';
import { ThematicService } from './thematic.service';

/** Thematic Classes com o que dá para fazer em cada uma. Usada na página própria e na turma. */
@Component({
  selector: 'cca-lista-thematic',
  imports: [DataLocalPipe, Dia, Etiqueta, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ul class="itens" *transloco="let t">
      @for (x of lista(); track x.id) {
        @let nome =
          (x.tema || t('thematic.sem_tema')) + ', ' + x.turma + ', ' + (x.data | dataLocal);
        <li>
          <div class="linha">
            <cca-dia [data]="x.data" aria-hidden="true" />
            <div>
              <strong>{{ x.tema || t('thematic.sem_tema') }}</strong>
              @if (comTurma()) {
                <span class="suave"
                  ><span aria-hidden="true">{{ x.emoji }}</span> {{ x.turma }}</span
                >
              }
              <span class="suave"
                >{{ x.data | dataLocal }}
                @if (x.provas.length) {
                  · {{ t('thematic.unidades') }}: {{ x.provas.join(', ') }}
                }
                @if (variosLivros()) {
                  · {{ x.livro }}
                }
              </span>
            </div>
          </div>
          <span class="acoes">
            @if (x.comNota) {
              <cca-etiqueta [tom]="x.comNota < x.alunos ? 'aviso' : 'sucesso'">{{
                t('thematic.com_nota', { n: x.comNota, total: x.alunos })
              }}</cca-etiqueta>
            } @else if (x.data > hoje) {
              <cca-etiqueta>{{ t('thematic.marcada') }}</cca-etiqueta>
            } @else if (x.temNota && x.alunos) {
              <cca-etiqueta tom="aviso">{{
                t(x.provas.length ? 'thematic.falta_nota' : 'thematic.falta_unidade')
              }}</cca-etiqueta>
            }
            <a
              mat-stroked-button
              [routerLink]="['/thematic-class', x.id]"
              [attr.aria-label]="
                t(x.podeLancar ? 'thematic.lancar' : 'thematic.abrir') + ': ' + nome
              "
              >{{ t(x.podeLancar ? 'thematic.lancar' : 'thematic.abrir') }}</a
            >
            @if (x.podeMudar) {
              <button
                mat-stroked-button
                type="button"
                [disabled]="ocupado()"
                (click)="editar(x)"
                [attr.aria-label]="t('thematic.editar') + ': ' + nome"
              >
                {{ t('thematic.editar') }}
              </button>
              @if (!x.comNota) {
                <button
                  mat-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="apagar(x)"
                  [attr.aria-label]="t('thematic.apagar') + ': ' + nome"
                >
                  {{ t('thematic.apagar') }}
                </button>
              }
            }
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    .linha {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .linha > div {
      min-width: 0;
    }
    .linha .suave {
      display: block;
    }
  `,
})
export class ListaThematic {
  private readonly servico = inject(ThematicService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  readonly lista = input.required<ThematicClass[]>();
  readonly comTurma = input(false);
  readonly variosLivros = input(false);
  readonly mudou = output();
  protected readonly hoje = hojeIso();
  protected readonly ocupado = signal(false);

  protected async editar(atual: ThematicClass): Promise<void> {
    await this.executar(async () => {
      const { unidades } = await this.servico.folha(atual.id);
      if (await abrirThematic(this.janela, { atual, unidades })) this.mudou.emit();
    });
  }
  protected async apagar(x: ThematicClass): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'thematic.apagar_titulo',
      texto: 'thematic.apagar_texto',
      confirmar: 'thematic.apagar',
      dados: { turma: x.turma },
    });
    if (sim)
      await this.executar(async () => {
        await this.servico.apagar(x.id);
        this.avisos.sucesso('thematic.apagada');
        this.mudou.emit();
      });
  }
  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await acao();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}

/** Verdadeiro quando algo foi salvo. */
export const abrirThematic = async (janela: MatDialog, data: DadosJanelaThematic) =>
  !!(await firstValueFrom(
    janela
      .open<JanelaThematic, DadosJanelaThematic, boolean>(JanelaThematic, {
        data,
        width: '640px',
        maxWidth: '95vw',
      })
      .afterClosed(),
  ));
