import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DadosReposicao, Falta, PainelReposicoes } from './modelos';

/** Toda mudança devolve a lista já atualizada, com o mesmo recorte de aluno. */
@Injectable({ providedIn: 'root' })
export class ReposicoesService {
  private readonly http = inject(HttpClient);
  private readonly url = (aluno: number | null, parte = '') =>
    `/api/reposicoes${parte}${aluno ? `?aluno=${aluno}` : ''}`;

  listar = (aluno: number | null) =>
    firstValueFrom(this.http.get<PainelReposicoes>(this.url(aluno)));
  marcar = (aluno: number | null, f: Falta, e: DadosReposicao) =>
    firstValueFrom(
      this.http.post<PainelReposicoes>(this.url(aluno), {
        alunoId: f.alunoId,
        turmaId: f.turmaId,
        dataFalta: f.dataFalta,
        ...e,
      }),
    );
  remarcar = (aluno: number | null, id: number, e: DadosReposicao) =>
    firstValueFrom(this.http.put<PainelReposicoes>(this.url(aluno, `/${id}`), e));
  cancelar = (aluno: number | null, id: number) =>
    firstValueFrom(this.http.delete<PainelReposicoes>(this.url(aluno, `/${id}`)));
  confirmar = (aluno: number | null, id: number, e: { veio: boolean; feito: string }) =>
    firstValueFrom(this.http.put<PainelReposicoes>(this.url(aluno, `/${id}/resultado`), e));
}
