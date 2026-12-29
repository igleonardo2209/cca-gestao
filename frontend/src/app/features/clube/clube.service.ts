import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DadosEncontro, FolhaEncontro, IdaAoClube, PainelClube } from './modelos';

@Injectable({ providedIn: 'root' })
export class ClubeService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<PainelClube>('/api/clube'));
  gravar = (id: number | null, d: DadosEncontro) =>
    firstValueFrom(
      id
        ? this.http.put<PainelClube>(`/api/clube/${id}`, d)
        : this.http.post<PainelClube>('/api/clube', d),
    );
  apagar = (id: number) => firstValueFrom(this.http.delete<PainelClube>(`/api/clube/${id}`));
  folha = (id: number) => firstValueFrom(this.http.get<FolhaEncontro>(`/api/clube/${id}`));
  marcar = (id: number, alunoId: number, venceu: boolean) =>
    firstValueFrom(
      this.http.put<FolhaEncontro>(`/api/clube/${id}/presencas/${alunoId}`, { venceu }),
    );
  desmarcar = (id: number, alunoId: number) =>
    firstValueFrom(this.http.delete<FolhaEncontro>(`/api/clube/${id}/presencas/${alunoId}`));
  doAluno = (id: number) => firstValueFrom(this.http.get<IdaAoClube[]>(`/api/clube/alunos/${id}`));
}
