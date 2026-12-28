import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AlunoDaTurma, DadosSubstituicao, DadosTurma, Turma, TurmaResumo } from './modelos';

/** `autorizar` dispensa os conflitos encontrados; a API só aceita da direção. */
@Injectable({ providedIn: 'root' })
export class TurmasService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<TurmaResumo[]>('/api/turmas'));
  obter = (id: number) => firstValueFrom(this.http.get<Turma>(`/api/turmas/${id}`));
  candidatos = (id: number) =>
    firstValueFrom(
      this.http.get<Pick<AlunoDaTurma, 'id' | 'codigo' | 'nome'>[]>(`/api/turmas/${id}/candidatos`),
    );
  criar = (t: DadosTurma, autorizar: boolean) =>
    firstValueFrom(this.http.post<Turma>('/api/turmas', { ...t, autorizar }));
  gravar = (id: number, t: DadosTurma, autorizar: boolean) =>
    firstValueFrom(this.http.put<Turma>(`/api/turmas/${id}`, { ...t, autorizar }));
  incluirAluno = (id: number, alunoId: number, autorizar: boolean) =>
    firstValueFrom(this.http.post<Turma>(`/api/turmas/${id}/alunos`, { alunoId, autorizar }));
  mudarInicio = (id: number, alunoId: number, desde: number) =>
    firstValueFrom(this.http.put<Turma>(`/api/turmas/${id}/alunos/${alunoId}`, { desde }));
  retirarAluno = (id: number, alunoId: number) =>
    firstValueFrom(this.http.delete<Turma>(`/api/turmas/${id}/alunos/${alunoId}`));
  transferir = (id: number, alunoId: number, destinoId: number, autorizar: boolean) =>
    firstValueFrom(
      this.http.post<Turma>(`/api/turmas/${id}/transferencias`, { alunoId, destinoId, autorizar }),
    );
  substituir = (id: number, s: DadosSubstituicao, autorizar: boolean) =>
    firstValueFrom(this.http.post<Turma>(`/api/turmas/${id}/substituicoes`, { ...s, autorizar }));
  removerSubstituicao = (id: number, substituicao: number) =>
    firstValueFrom(this.http.delete<Turma>(`/api/turmas/${id}/substituicoes/${substituicao}`));
  encerrar = (id: number) =>
    firstValueFrom(this.http.post<Turma>(`/api/turmas/${id}/encerrar`, {}));
}
