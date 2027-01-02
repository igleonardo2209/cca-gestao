import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ComSenha,
  DadosAcesso,
  PermissoesCargo,
  PessoaSemAcesso,
  RegraCargo,
  Usuario,
  UsuarioResumo,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);

  listar = () => firstValueFrom(this.http.get<UsuarioResumo[]>('/api/usuarios'));
  semAcesso = () => firstValueFrom(this.http.get<PessoaSemAcesso[]>('/api/usuarios/disponiveis'));
  obter = (id: number) => firstValueFrom(this.http.get<Usuario>(`/api/usuarios/${id}`));
  criar = (colaboradorId: number, d: DadosAcesso & { senha: string }) =>
    firstValueFrom(this.http.post<ComSenha>('/api/usuarios', { colaboradorId, ...d }));
  /** Conta da TV da recepção. */
  criarTv = (d: { nome: string; usuario: string; senha: string }) =>
    firstValueFrom(this.http.post<ComSenha>('/api/usuarios/tv', d));
  /** A senha é a de quem está mudando, e só é pedida quando o cargo muda. */
  gravar = (id: number, d: DadosAcesso & { senha?: string }) =>
    firstValueFrom(this.http.put<Usuario>(`/api/usuarios/${id}`, d));
  desbloquear = (id: number) =>
    firstValueFrom(this.http.post<Usuario>(`/api/usuarios/${id}/desbloqueio`, {}));
  novaSenha = (id: number, senha: string) =>
    firstValueFrom(this.http.post<ComSenha>(`/api/usuarios/${id}/senha`, { senha }));
  desligarDoisFatores = (id: number, senha: string) =>
    firstValueFrom(this.http.post<Usuario>(`/api/usuarios/${id}/dois-fatores/desligar`, { senha }));
  ativar = (id: number, ativo: boolean) =>
    firstValueFrom(this.http.put<Usuario>(`/api/usuarios/${id}/situacao`, { ativo }));

  permissoes = (cargo: string) =>
    firstValueFrom(this.http.get<PermissoesCargo>(`/api/permissoes/${cargo}`));
  gravarPermissoes = (cargo: string, r: RegraCargo) =>
    firstValueFrom(this.http.put<PermissoesCargo>(`/api/permissoes/${cargo}`, r));
}
