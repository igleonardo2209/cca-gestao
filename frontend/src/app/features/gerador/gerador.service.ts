import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { DadosMaterial, DadosPedidoLivro, PainelGerador } from './modelos';

@Injectable({ providedIn: 'root' })
export class GeradorService {
  private readonly http = inject(HttpClient);
  private readonly uma = (o: Observable<PainelGerador>) => firstValueFrom(o);

  painel = () => this.uma(this.http.get<PainelGerador>('/api/gerador'));
  incluirMaterial = (d: DadosMaterial) =>
    this.uma(this.http.post<PainelGerador>('/api/gerador/materiais', d));
  apagarMaterial = (id: number) =>
    this.uma(this.http.delete<PainelGerador>(`/api/gerador/materiais/${id}`));
  gravarPedido = (id: number | null, d: DadosPedidoLivro) =>
    this.uma(
      id
        ? this.http.put<PainelGerador>(`/api/gerador/livros/${id}`, d)
        : this.http.post<PainelGerador>('/api/gerador/livros', d),
    );
  apagarPedido = (id: number) =>
    this.uma(this.http.delete<PainelGerador>(`/api/gerador/livros/${id}`));
}
