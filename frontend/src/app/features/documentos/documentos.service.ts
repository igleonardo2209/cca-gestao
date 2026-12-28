import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AlunoParaDocumento,
  Documento,
  DocumentoResumo,
  OpcoesDocumento,
  PedidoDocumento,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class DocumentosService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<DocumentoResumo[]>('/api/documentos'));
  alunos = () => firstValueFrom(this.http.get<AlunoParaDocumento[]>('/api/documentos/alunos'));
  opcoes = (alunoId: number) =>
    firstValueFrom(this.http.get<OpcoesDocumento>(`/api/documentos/opcoes/${alunoId}`));
  obter = (id: number) => firstValueFrom(this.http.get<Documento>(`/api/documentos/${id}`));
  previa = (p: PedidoDocumento) =>
    firstValueFrom(this.http.post<Documento>('/api/documentos/previa', p));
  emitir = (p: PedidoDocumento) => firstValueFrom(this.http.post<Documento>('/api/documentos', p));
}
