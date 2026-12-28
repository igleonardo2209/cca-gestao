import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Anotacoes } from './anotacoes-modelos';
import {
  Aluno,
  DadosAluno,
  IdiomaEnviado,
  LinhaImportacao,
  Responsavel,
  ResponsavelComAlunos,
  ResultadoImportacao,
  SituacaoAluno,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class AlunosService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<Aluno[]>('/api/alunos'));
  obter = (id: number) => firstValueFrom(this.http.get<Aluno>(`/api/alunos/${id}`));
  criar = (a: DadosAluno) => firstValueFrom(this.http.post<Aluno>('/api/alunos', a));
  gravar = (id: number, a: DadosAluno) =>
    firstValueFrom(this.http.put<Aluno>(`/api/alunos/${id}`, a));
  mudarSituacao = (id: number, situacao: SituacaoAluno) =>
    firstValueFrom(this.http.post<Aluno>(`/api/alunos/${id}/situacao`, { situacao }));
  definirIdioma = (id: number, e: IdiomaEnviado) =>
    firstValueFrom(this.http.post<Aluno>(`/api/alunos/${id}/idiomas`, e));
  interromperIdioma = (id: number, idioma: string) =>
    firstValueFrom(this.http.post<Aluno>(`/api/alunos/${id}/idiomas/interromper`, { idioma }));

  anotacoes = (id: number) =>
    firstValueFrom(this.http.get<Anotacoes>(`/api/alunos/${id}/anotacoes`));
  /** Sem `anotacao`, cria uma nova. */
  gravarAnotacao = (id: number, texto: string, anotacao?: number) =>
    firstValueFrom(
      anotacao
        ? this.http.put<Anotacoes>(`/api/alunos/${id}/anotacoes/${anotacao}`, { texto })
        : this.http.post<Anotacoes>(`/api/alunos/${id}/anotacoes`, { texto }),
    );
  excluirAnotacao = (id: number, anotacao: number) =>
    firstValueFrom(this.http.delete<Anotacoes>(`/api/alunos/${id}/anotacoes/${anotacao}`));

  responsaveis = () => firstValueFrom(this.http.get<ResponsavelComAlunos[]>('/api/responsaveis'));
  responsavel = (id: number) =>
    firstValueFrom(this.http.get<ResponsavelComAlunos>(`/api/responsaveis/${id}`));
  gravarResponsavel = (id: number, r: Omit<Responsavel, 'id'>) =>
    firstValueFrom(this.http.put<ResponsavelComAlunos>(`/api/responsaveis/${id}`, r));

  modeloPlanilha = () =>
    firstValueFrom(this.http.get('/api/alunos/importacao/modelo', { responseType: 'blob' }));
  conferirPlanilha(arquivo: File): Promise<LinhaImportacao[]> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return firstValueFrom(this.http.post<LinhaImportacao[]>('/api/alunos/importacao', corpo));
  }
  importar = (linhas: LinhaImportacao[]) =>
    firstValueFrom(this.http.post<ResultadoImportacao>('/api/alunos/importacao/confirmar', linhas));
}
