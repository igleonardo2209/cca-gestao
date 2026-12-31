import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import {
  AutorizacaoImagem,
  NovaAutorizacao,
  NovoPedido,
  PainelBackups,
  PainelLgpd,
  PedidoLgpd,
  SecaoExportada,
  Titular,
  TipoTitular,
} from './privacidade';

@Injectable({ providedIn: 'root' })
export class PrivacidadeService {
  private readonly http = inject(HttpClient);
  private readonly uma = <T>(o: Observable<T>) => firstValueFrom(o);

  backups = () => this.uma(this.http.get<PainelBackups>('/api/backups'));
  fazerBackup = () => this.uma(this.http.post<PainelBackups>('/api/backups', null));
  restaurar = (id: number, e: { motivo: string; senha: string; palavra: string }) =>
    this.uma(this.http.post<PainelBackups>(`/api/backups/${id}/restauracao`, e));
  cancelarRestauracao = (id: number) =>
    this.uma(this.http.delete<PainelBackups>(`/api/backups/restauracoes/${id}`));

  lgpd = () => this.uma(this.http.get<PainelLgpd>('/api/lgpd'));
  titulares = () => this.uma(this.http.get<Titular[]>('/api/lgpd/titulares'));
  pedido = (id: number) => this.uma(this.http.get<PedidoLgpd>(`/api/lgpd/pedidos/${id}`));
  registrar = (p: NovoPedido) => this.uma(this.http.post<PedidoLgpd>('/api/lgpd/pedidos', p));
  concluir = (id: number, situacao: 'ATENDIDO' | 'NEGADO', resposta: string) =>
    this.uma(this.http.put<PedidoLgpd>(`/api/lgpd/pedidos/${id}`, { situacao, resposta }));
  exportar = (tipo: TipoTitular, id: number) =>
    this.uma(this.http.post<SecaoExportada[]>('/api/lgpd/exportacao', { tipo, id }));
  /** Só o que o servidor conhece: ele recusa campo a mais, como o motivo da mesma janela. */
  anonimizar = (
    tipo: TipoTitular,
    id: number,
    { senha, palavra }: { senha: string; palavra: string },
  ) => this.uma(this.http.post<Titular>('/api/lgpd/anonimizacao', { tipo, id, senha, palavra }));

  autorizarImagem = (alunoId: number, e: NovaAutorizacao) =>
    this.uma(this.http.post<{ imagem: AutorizacaoImagem }>(`/api/alunos/${alunoId}/imagem`, e));
  retirarImagem = (alunoId: number) =>
    this.uma(this.http.delete<{ imagem: AutorizacaoImagem }>(`/api/alunos/${alunoId}/imagem`));
}
