import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import {
  Boletim,
  DadosAvaliacao,
  Lancamento,
  NotaEnviada,
  NotasDaTurma,
  ParteDaDivisao,
  PainelNotas,
  RecuperacaoEnviada,
} from './modelos';

const prova = (turmaId: string, n: number) => `/api/turmas/${turmaId}/notas/${n}`;
const boletim = (turmaId: string, alunoId: number) => `/api/turmas/${turmaId}/boletins/${alunoId}`;

@Injectable({ providedIn: 'root' })
export class AvaliacoesService {
  private readonly http = inject(HttpClient);
  private readonly uma = <T>(o: Observable<T>) => firstValueFrom(o);

  painel = () => this.uma(this.http.get<PainelNotas>('/api/notas'));
  turma = (id: string) => this.uma(this.http.get<NotasDaTurma>(`/api/turmas/${id}/notas`));
  prova = (turmaId: string, n: number) => this.uma(this.http.get<Lancamento>(prova(turmaId, n)));
  lancar = (turmaId: string, n: number, notas: NotaEnviada[]) =>
    this.uma(this.http.put<Lancamento>(prova(turmaId, n), notas));
  dividir = (turmaId: string, n: number, partes: ParteDaDivisao[]) =>
    this.uma(this.http.put<Lancamento>(`${prova(turmaId, n)}/divisao`, partes));
  recuperar = (turmaId: string, n: number, e: RecuperacaoEnviada) =>
    this.uma(this.http.post<Lancamento>(`${prova(turmaId, n)}/recuperacoes`, e));
  desfazerRecuperacao = (turmaId: string, n: number, avaliacaoId: number, alunoId: number) =>
    this.uma(
      this.http.delete<Lancamento>(`${prova(turmaId, n)}/recuperacoes/${avaliacaoId}/${alunoId}`),
    );
  /** `padrao`: ajusta a avaliação que o critério já tem, em vez de acrescentar outra. */
  criarAvaliacao = (turmaId: string, n: number, d: DadosAvaliacao, padrao: boolean) =>
    this.uma(this.http.post<Lancamento>(`${prova(turmaId, n)}/avaliacoes`, { ...d, padrao }));
  editarAvaliacao = (turmaId: string, n: number, id: number, d: DadosAvaliacao) =>
    this.uma(this.http.put<Lancamento>(`${prova(turmaId, n)}/avaliacoes/${id}`, d));
  excluirAvaliacao = (turmaId: string, n: number, id: number) =>
    this.uma(this.http.delete<Lancamento>(`${prova(turmaId, n)}/avaliacoes/${id}`));

  boletim = (turmaId: string, alunoId: number) =>
    this.uma(this.http.get<Boletim>(boletim(turmaId, alunoId)));
  observar = (turmaId: string, alunoId: number, texto: string) =>
    this.uma(this.http.post<Boletim>(`${boletim(turmaId, alunoId)}/observacoes`, { texto }));
  removerObservacao = (turmaId: string, alunoId: number, id: number) =>
    this.uma(this.http.delete<Boletim>(`${boletim(turmaId, alunoId)}/observacoes/${id}`));
}
