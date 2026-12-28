import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface Anexo {
  id: number;
  nome: string;
  tamanho: number;
}
/** Conferidos também no servidor, que olha o conteúdo do arquivo. */
export const EXTENSOES = ['pdf', 'jpg', 'jpeg', 'png', 'docx', 'xlsx', 'pptx'];
export const MAX_ANEXOS = 5;
export const MAX_BYTES = 10 * 1024 * 1024;

@Injectable({ providedIn: 'root' })
export class AnexosService {
  private readonly http = inject(HttpClient);

  /** O arquivo só fica visível para outros quando o registro que o usa é salvo. */
  enviar(arquivo: File): Promise<Anexo> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return firstValueFrom(this.http.post<Anexo>('/api/arquivos', corpo));
  }

  async baixar(a: Anexo): Promise<void> {
    const blob = await firstValueFrom(
      this.http.get(`/api/arquivos/${a.id}`, { responseType: 'blob' }),
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = a.nome;
    link.click();
    // O Safari ainda lê o endereço depois do clique.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
