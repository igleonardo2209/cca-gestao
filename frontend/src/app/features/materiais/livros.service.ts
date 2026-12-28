import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { IdiomaEnsino, Livro, LivroEnviado } from './modelos';

@Injectable({ providedIn: 'root' })
export class LivrosService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<Livro[]>('/api/livros'));
  obter = (id: number) => firstValueFrom(this.http.get<Livro>(`/api/livros/${id}`));
  idiomas = () => firstValueFrom(this.http.get<IdiomaEnsino[]>('/api/idiomas'));
  criar = (l: LivroEnviado) => firstValueFrom(this.http.post<Livro>('/api/livros', l));
  gravar = (id: number, l: LivroEnviado) =>
    firstValueFrom(this.http.put<Livro>(`/api/livros/${id}`, l));
  descartarRascunho = (id: number) =>
    firstValueFrom(this.http.delete<Livro>(`/api/livros/${id}/rascunho`));
}
