import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Escolha, PainelProximoLivro, Pagamento, PedidoDeLivro } from './modelos';

const ROTA = '/api/proximo-livro';

@Injectable({ providedIn: 'root' })
export class ProximoLivroService {
  private readonly http = inject(HttpClient);

  painel = () => firstValueFrom(this.http.get<PainelProximoLivro>(ROTA));
  doAluno = (id: number) => firstValueFrom(this.http.get<PedidoDeLivro[]>(`${ROTA}/aluno/${id}`));
  solicitar = (alunoId: number, livroId: number, pagamento: Pagamento) =>
    firstValueFrom(this.http.post<PainelProximoLivro>(ROTA, { alunoId, livroId, pagamento }));
  /** Todos os que se podem pedir. */
  livros = () => firstValueFrom(this.http.get<Escolha[]>(`${ROTA}/livros`));
  corrigir = (id: number, livroId: number, pagamento: Pagamento) =>
    firstValueFrom(this.http.put<PainelProximoLivro>(`${ROTA}/${id}`, { livroId, pagamento }));
  desfazer = (id: number) => firstValueFrom(this.http.delete<PainelProximoLivro>(`${ROTA}/${id}`));
}
