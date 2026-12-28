import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import {
  Boletim,
  DadosAvaliacao,
  Lancamento,
  NotaEnviada,
  NotasDaTurma,
  PainelNotas,
  RecuperacaoEnviada,
} from './modelos';

const prova = (turmaId: number, n: number) => `/api/turmas/${turmaId}/notas/${n}`;
const boletim = (turmaId: number, alunoId: number) => `/api/turmas/${turmaId}/boletins/${alunoId}`;

@Injectable({ providedIn: 'root' })
export class AvaliacoesService {
  private readonly http = inject(HttpClient);
  private readonly uma = <T>(o: Observable<T>) => firstValueFrom(o);

  painel = () => this.uma(this.http.get<PainelNotas>('/api/notas'));
  turma = (id: number) => this.uma(this.http.get<NotasDaTurma>(`/api/turmas/${id}/notas`));
  prova = (turmaId: number, n: number) => this.uma(this.http.get<Lancamento>(prova(turmaId, n)));
  lancar = (turmaId: number, n: number, notas: NotaEnviada[]) =>
    this.uma(this.http.put<Lancamento>(prova(turmaId, n), notas));
  recuperar = (turmaId: number, n: number, e: RecuperacaoEnviada) =>
    this.uma(this.http.post<Lancamento>(`${prova(turmaId, n)}/recuperacoes`, e));
  desfazerRecuperacao = (turmaId: number, n: number, avaliacaoId: number, alunoId: number) =>
    this.uma(
      this.http.delete<Lancamento>(`${prova(turmaId, n)}/recuperacoes/${avaliacaoId}/${alunoId}`),
    );
  /** `padrao`: ajusta a avaliação que o critério já tem, em vez de acrescentar outra. */
  criarAvaliacao = (turmaId: number, n: number, d: DadosAvaliacao, padrao: boolean) =>
    this.uma(this.http.post<Lancamento>(`${prova(turmaId, n)}/avaliacoes`, { ...d, padrao }));
  editarAvaliacao = (turmaId: number, n: number, id: number, d: DadosAvaliacao) =>
    this.uma(this.http.put<Lancamento>(`${prova(turmaId, n)}/avaliacoes/${id}`, d));
  excluirAvaliacao = (turmaId: number, n: number, id: number) =>
    this.uma(this.http.delete<Lancamento>(`${prova(turmaId, n)}/avaliacoes/${id}`));

  boletim = (turmaId: number, alunoId: number) =>
    this.uma(this.http.get<Boletim>(boletim(turmaId, alunoId)));
  observar = (turmaId: number, alunoId: number, texto: string) =>
    this.uma(this.http.post<Boletim>(`${boletim(turmaId, alunoId)}/observacoes`, { texto }));
  removerObservacao = (turmaId: number, alunoId: number, id: number) =>
    this.uma(this.http.delete<Boletim>(`${boletim(turmaId, alunoId)}/observacoes/${id}`));
}
