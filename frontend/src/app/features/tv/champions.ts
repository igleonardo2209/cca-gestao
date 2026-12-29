import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { DataLocalPipe } from '../../shared/formatos';
import { Letreiro } from './letreiro';
import { Periodo, PERIODOS, TelaTv, trimestreDe } from './modelos';
import { Podio } from './podio';

/** O painel da competição, igual ao site CCA Champions da escola. */
@Component({
  selector: 'cca-champions',
  imports: [DataLocalPipe, Letreiro, Podio, RouterLink, TranslocoDirective],
  templateUrl: './champions.html',
  styleUrl: './champions.scss',
})
export class Champions {
  readonly dados = input.required<TelaTv>();
  readonly parado = input(false);
  readonly telaCheia = output();
  protected readonly podeLancar = inject(SessaoService).pode('champions:lancar');
  protected readonly periodos = PERIODOS;
  private readonly escolhido = signal<Periodo | null>(null);
  protected readonly periodo = computed(() => this.escolhido() ?? trimestreDe(this.dados().hoje));
  protected readonly placar = computed(() => this.dados().placares[this.periodo()]);
  protected escolher(p: string): void {
    this.escolhido.set(p as Periodo);
  }
  /** Mantém "4º trimestre" na mesma linha. */
  protected junto = (texto: string) => texto.replaceAll(' ', '\u00a0');
}
