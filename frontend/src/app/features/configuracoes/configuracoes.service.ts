import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessaoService } from '../../core/sessao.service';
import { Configuracao, PaginaConfiguracao, Secao } from './modelos';

@Injectable({ providedIn: 'root' })
export class ConfiguracoesService {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(SessaoService);

  obter = () => firstValueFrom(this.http.get<PaginaConfiguracao>('/api/configuracoes'));

  async gravar<S extends Secao>(secao: S, valor: Configuracao[S]): Promise<PaginaConfiguracao> {
    const r = await firstValueFrom(
      this.http.put<PaginaConfiguracao>(`/api/configuracoes/${secao}`, valor),
    );
    // Os formulários leem alguns destes valores da sessão. Já está salvo: falhar aqui não é erro.
    await this.sessao.atualizar().catch(() => null);
    return r;
  }
}
