import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiVolumeHigh, mdiVolumeOff } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { Campainha } from './campainha';

/** Liga e desliga o som de solicitação nova. O clique toca o som nos dois casos. */
@Component({
  selector: 'cca-botao-som',
  imports: [Icone, MatButtonModule, TranslocoDirective],
  template: `
    <button
      *transloco="let t"
      mat-stroked-button
      type="button"
      [attr.aria-pressed]="ligado()"
      (click)="alternar()"
    >
      <cca-icone [desenho]="ligado() ? icones.ligado : icones.desligado" />
      {{ t(ligado() ? 'solicitacoes.som_ligado' : 'solicitacoes.som_desligado') }}
    </button>
  `,
  styles: `
    cca-icone {
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
    }
  `,
})
export class BotaoSom {
  private readonly sessao = inject(SessaoService);
  private readonly avisos = inject(AvisosService);
  private readonly campainha = inject(Campainha);
  protected readonly icones = { ligado: mdiVolumeHigh, desligado: mdiVolumeOff };
  private readonly preferencias = inject(PreferenciasService).atual;
  protected readonly ligado = computed(() => this.preferencias().somSolicitacoes !== false);

  protected async alternar(): Promise<void> {
    const ligar = !this.ligado();
    // Toca ao ligar e ao desligar, para a pessoa saber de que som se trata.
    void this.campainha.tocar();
    await this.sessao
      .preferir({ somSolicitacoes: ligar })
      .catch((e: unknown) => this.avisos.erro(e));
  }
}
