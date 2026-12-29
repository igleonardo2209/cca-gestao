import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Aula,
  AulaEnviada,
  AulasDaTurma,
  ConteudoAula,
  Correcao,
  MinhasAulas,
  PainelFrequencia,
  PresencaEnviada,
} from './modelos';
import { EntregaEnviada, TarefasDaTurma } from './tarefas';

const aula = (turmaId: number, data: string) => `/api/turmas/${turmaId}/aulas/${data}`;

@Injectable({ providedIn: 'root' })
export class FrequenciaService {
  private readonly http = inject(HttpClient);

  painel(de: string, ate: string): Promise<PainelFrequencia> {
    const q = new URLSearchParams({ ...(de && { de }), ...(ate && { ate }) }).toString();
    return firstValueFrom(this.http.get<PainelFrequencia>(`/api/frequencia${q ? `?${q}` : ''}`));
  }
  minhas = () => firstValueFrom(this.http.get<MinhasAulas>('/api/aulas/minhas'));
  correcoes = () => firstValueFrom(this.http.get<Correcao[]>('/api/correcoes'));
  decidir = (id: number, aprovar: boolean) =>
    firstValueFrom(this.http.post<Correcao>(`/api/correcoes/${id}`, { aprovar }));
  aulas = (turmaId: number) =>
    firstValueFrom(this.http.get<AulasDaTurma>(`/api/turmas/${turmaId}/aulas`));
  obter = (turmaId: number, data: string) =>
    firstValueFrom(this.http.get<Aula>(aula(turmaId, data)));
  registrar = (turmaId: number, data: string, e: AulaEnviada) =>
    firstValueFrom(this.http.post<Aula>(aula(turmaId, data), e));
  gravarConteudo = (turmaId: number, data: string, e: ConteudoAula) =>
    firstValueFrom(this.http.put<Aula>(`${aula(turmaId, data)}/conteudo`, e));
  tarefas = (turmaId: number) =>
    firstValueFrom(this.http.get<TarefasDaTurma>(`/api/turmas/${turmaId}/tarefas`));
  conferirTarefa = (
    turmaId: number,
    data: string,
    e: { origem: string; entregas: EntregaEnviada[] },
  ) => firstValueFrom(this.http.put<Aula>(`${aula(turmaId, data)}/tarefa`, e));
  justificar = (turmaId: number, data: string, alunoId: number, texto: string) =>
    firstValueFrom(
      this.http.post<Aula>(`${aula(turmaId, data)}/justificativas`, { alunoId, texto }),
    );
  corrigir = (turmaId: number, data: string, presencas: PresencaEnviada[], motivo: string) =>
    firstValueFrom(this.http.post<Aula>(`${aula(turmaId, data)}/correcoes`, { presencas, motivo }));
  excluir = (turmaId: number, data: string) =>
    firstValueFrom(this.http.delete<Aula>(aula(turmaId, data)));
}
