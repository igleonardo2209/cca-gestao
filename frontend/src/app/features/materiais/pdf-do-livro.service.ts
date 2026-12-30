import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ErroApi } from '../../core/erros';
import { MAX_PDF, PdfDoLivro } from './modelos';

@Injectable({ providedIn: 'root' })
export class PdfDoLivroService {
  private readonly http = inject(HttpClient);
  /** Sem `prova`, o PDF é o do próprio livro. */
  private readonly rota = (id: number, prova?: string | null) =>
    prova ? `/api/livros/${id}/provas/${prova}` : `/api/livros/${id}/pdf`;

  abrir = (id: number, prova?: string | null) =>
    firstValueFrom(this.http.get(this.rota(id, prova), { responseType: 'blob' }));
  async enviar(id: number, arquivo: File, prova?: string | null): Promise<PdfDoLivro> {
    if (arquivo.size > MAX_PDF) throw new ErroApi({ status: 400, codigo: 'pdf_grande' });
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return firstValueFrom(this.http.put<PdfDoLivro>(this.rota(id, prova), corpo));
  }
  /** Em que folha do PDF está a página 1 do livro. */
  numerar = (id: number, primeira: number) =>
    firstValueFrom(this.http.patch<PdfDoLivro>(this.rota(id), { primeira }));
  remover = (id: number, prova?: string | null) =>
    firstValueFrom(this.http.delete<null>(this.rota(id, prova)));
}
