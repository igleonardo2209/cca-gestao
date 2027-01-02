import { inject, Injectable, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';

/** Liga e desliga o passeio; quem desenha é o `cca-guia`, na moldura da aplicação. */
@Injectable({ providedIn: 'root' })
export class TutorialService {
  private readonly sessao = inject(SessaoService);
  private readonly preferencias = inject(PreferenciasService).atual;
  private readonly avisos = inject(AvisosService);
  readonly aberto = signal(false);

  /** Na primeira entrada da pessoa. Fica gravado na conta: não repete em outro aparelho. */
  seForNovo(): void {
    const s = this.sessao.atual();
    if (s && !s.trocarSenha && !this.preferencias().tutorialVisto) this.abrir();
  }
  abrir(): void {
    this.aberto.set(true);
  }
  async fechar(): Promise<void> {
    this.aberto.set(false);
    if (this.sessao.atual() && !this.preferencias().tutorialVisto)
      await this.sessao.preferir({ tutorialVisto: true }).catch((e) => this.avisos.erro(e));
  }
}
