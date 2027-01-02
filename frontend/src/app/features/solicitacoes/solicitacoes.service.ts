import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificacoesService } from '../notificacoes/notificacoes.service';
import { DadosSolicitacao, OpcoesSolicitacao, SituacaoSolicitacao, Solicitacao } from './modelos';

@Injectable({ providedIn: 'root' })
export class SolicitacoesService {
  private readonly http = inject(HttpClient);
  private readonly central = inject(NotificacoesService).central;
  /** Muda quando chega aviso de solicitação: quem está com a lista aberta a atualiza. */
  readonly novidade = computed(
    () => this.central()?.itens.find((n) => n.tipo === 'SOLICITACAO')?.em ?? '',
  );

  listar = () => firstValueFrom(this.http.get<Solicitacao[]>('/api/solicitacoes'));
  obter = (id: number) => firstValueFrom(this.http.get<Solicitacao>(`/api/solicitacoes/${id}`));
  opcoes = () => firstValueFrom(this.http.get<OpcoesSolicitacao>('/api/solicitacoes/opcoes'));
  pedir = (d: DadosSolicitacao) =>
    firstValueFrom(this.http.post<Solicitacao>('/api/solicitacoes', d));
  mudar = (id: number, situacao: SituacaoSolicitacao, texto = '') =>
    firstValueFrom(
      this.http.put<Solicitacao>(`/api/solicitacoes/${id}/situacao`, { situacao, texto }),
    );
  finalizar = (id: number) =>
    firstValueFrom(this.http.post<Solicitacao>(`/api/solicitacoes/${id}/finalizar`, {}));
  escrever = (id: number, texto: string) =>
    firstValueFrom(this.http.post<Solicitacao>(`/api/solicitacoes/${id}/mensagens`, { texto }));
}
