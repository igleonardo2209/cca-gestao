import { Component, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { FrequenciaService } from './frequencia.service';
import { Correcao } from './modelos';

/** Pedidos de correção: o que muda, quem pediu e, para quem aprova, a decisão. */
@Component({
  selector: 'cca-lista-correcoes',
  imports: [DataLocalPipe, Etiqueta, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <ul class="itens" *transloco="let t">
      @for (c of correcoes(); track c.id) {
        <li>
          <span>
            @if (comTurma()) {
              <a class="ir" [routerLink]="['/frequencia', c.turmaId, c.data]"
                >{{ c.turma }}, {{ c.data | dataLocal }}</a
              >
            }
            @for (m of c.mudancas; track $index) {
              <span class="mudanca"
                ><strong>{{ m.aluno }}</strong
                >:
                {{
                  t('frequencia.de_para', {
                    de: t('presenca.' + m.de),
                    para: t('presenca.' + m.para),
                  })
                }}
                @if (m.justificativa) {
                  ({{ m.justificativa }})
                }
              </span>
            }
            @if (c.motivo) {
              <span class="suave">{{ t('frequencia.motivo') }}: {{ c.motivo }}</span>
            }
            <span class="suave">{{ c.por }} · {{ c.em | dataLocal }}</span>
          </span>
          @if (c.situacao !== 'PENDENTE') {
            <cca-etiqueta [tom]="c.situacao === 'APROVADA' ? 'sucesso' : 'neutro'"
              >{{ t('frequencia.' + c.situacao) }}: {{ c.decididaPor }}</cca-etiqueta
            >
          } @else if (podeAprovar()) {
            <span class="acoes">
              <button mat-stroked-button [disabled]="ocupado()" (click)="decidir(c, false)">
                {{ t('frequencia.recusar') }}
              </button>
              <button mat-flat-button [disabled]="ocupado()" (click)="decidir(c, true)">
                {{ t('frequencia.aprovar') }}
              </button>
            </span>
          } @else {
            <cca-etiqueta tom="aviso">{{ t('frequencia.PENDENTE') }}</cca-etiqueta>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    .mudanca {
      display: block;
    }
  `,
})
export class ListaCorrecoes {
  private readonly servico = inject(FrequenciaService);
  private readonly avisos = inject(AvisosService);
  readonly correcoes = input.required<Correcao[]>();
  readonly podeAprovar = input(false);
  readonly comTurma = input(false);
  readonly decidida = output<void>();
  protected readonly ocupado = signal(false);

  protected async decidir(c: Correcao, aprovar: boolean): Promise<void> {
    this.ocupado.set(true);
    try {
      await this.servico.decidir(c.id, aprovar);
      this.avisos.sucesso(aprovar ? 'frequencia.aprovada_aviso' : 'frequencia.recusada_aviso');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
      // Também na falha: outra pessoa pode ter decidido antes.
      this.decidida.emit();
    }
  }
}
