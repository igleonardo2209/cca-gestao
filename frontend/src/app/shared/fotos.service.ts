import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** De quem é a foto. Quem tem acesso ao sistema usa a do próprio cadastro na equipe. */
export type DonoFoto = 'alunos' | 'equipe';
/** Lado da foto guardada, em pixels. */
export const LADO_FOTO = 320;

@Injectable({ providedIn: 'root' })
export class FotosService {
  private readonly http = inject(HttpClient);
  /** A mesma foto aparece em várias telas: busca uma vez por versão. */
  private readonly prontas = new Map<string, Promise<string>>();

  /** `versao` muda a cada troca; 0 é quem ainda não tem foto. */
  endereco(dono: DonoFoto, id: number, versao: number, origem = '/api/fotos'): Promise<string> {
    const chave = `${origem}/${dono}/${id}/${versao}`;
    const pronta = this.prontas.get(chave);
    if (pronta) return pronta;
    const busca = firstValueFrom(
      this.http.get(`${origem}/${dono}/${id}`, { responseType: 'blob' }),
    ).then((b) => URL.createObjectURL(b));
    this.prontas.set(chave, busca);
    // Uma falha de rede não pode valer para sempre.
    busca.catch(() => this.prontas.delete(chave));
    return busca;
  }
  gravar = (dono: DonoFoto, id: number, imagem: string) =>
    firstValueFrom(this.http.put<{ foto: number }>(`/api/fotos/${dono}/${id}`, { imagem }));
  remover = (dono: DonoFoto, id: number) =>
    firstValueFrom(this.http.delete<{ foto: number }>(`/api/fotos/${dono}/${id}`));
}
