import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { GrupoMenu, MENU } from '../config/menu';
import { Preferencias, Sessao } from './modelos';
import { PreferenciasService } from './preferencias.service';

export function menuPermitido(permissoes: Record<string, unknown>): GrupoMenu[] {
  return MENU.map((g) => ({
    ...g,
    itens: g.itens.filter((i) => `${i.id}:ver` in permissoes),
  })).filter((g) => g.itens.length > 0);
}

@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly preferencias = inject(PreferenciasService);
  private readonly estado = signal<Sessao | null>(null);
  private consulta?: Promise<Sessao | null>;
  /** O que a pessoa mudou na tela de entrada: continua valendo depois de entrar. */
  private escolhido: Partial<Preferencias> = {};

  readonly atual = this.estado.asReadonly();
  /** Quantas vezes alguém entrou nesta página. Recarregar com a sessão aberta não conta. */
  readonly entradas = signal(0);
  readonly menu = computed(() => menuPermitido(this.estado()?.permissoes ?? {}));

  /** Só esconde o que não se aplica: quem decide de fato é a API. */
  pode(permissao: string): boolean {
    return permissao in (this.estado()?.permissoes ?? {});
  }

  /** Falso quando o cargo só alcança as próprias turmas. */
  alcancaTodos(permissao: string): boolean {
    return this.estado()?.permissoes[permissao] === 'TODOS';
  }

  /** Pergunta à API, uma vez por carga da página, se já existe sessão. */
  carregar(): Promise<Sessao | null> {
    this.consulta ??= firstValueFrom(this.http.get<Sessao>('/api/sessao')).then(
      (s) => this.iniciar(s),
      () => null,
    );
    return this.estado() ? Promise.resolve(this.estado()) : this.consulta;
  }

  /** Falso quando ainda falta o código da segunda etapa. */
  async entrar(email: string, senha: string): Promise<boolean> {
    const r = await firstValueFrom(
      this.http.post<Sessao | { etapa: 'CODIGO' }>('/api/sessao', { email, senha }),
    );
    if ('etapa' in r) return false;
    this.chegar(r);
    return true;
  }
  async entrarComCodigo(codigo: string): Promise<void> {
    this.chegar(await firstValueFrom(this.http.post<Sessao>('/api/sessao/codigo', { codigo })));
  }
  /** A cada entrada, o som de solicitação volta ligado, mesmo que tenha sido desligado antes (D92). */
  private chegar(s: Sessao): void {
    if (s.preferencias.somSolicitacoes === false)
      this.escolhido = { ...this.escolhido, somSolicitacoes: true };
    this.entradas.update((n) => n + 1);
    this.iniciar(s);
  }

  /** Depois de mudar algo que a sessão carrega: senha, permissões ou valores da escola. */
  async atualizar(): Promise<void> {
    this.iniciar(await firstValueFrom(this.http.get<Sessao>('/api/sessao')));
  }

  async sair(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/sessao'));
    this.encerrar();
  }

  expirar(): void {
    if (this.estado()) this.encerrar({ expirada: 1 });
  }

  async preferir(mudanca: Partial<Preferencias>): Promise<void> {
    const anterior = this.preferencias.atual();
    const nova = { ...anterior, ...mudanca };
    this.preferencias.aplicar(nova);
    if (!this.estado()) {
      this.escolhido = { ...this.escolhido, ...mudanca };
      return;
    }
    try {
      await firstValueFrom(this.http.put('/api/conta/preferencias', nova));
    } catch (e) {
      this.preferencias.aplicar(anterior);
      throw e;
    }
  }

  async trocarSenha(atual: string, nova: string): Promise<void> {
    await firstValueFrom(this.http.put('/api/conta/senha', { atual, nova }));
  }

  private iniciar(s: Sessao): Sessao {
    this.estado.set(s);
    const escolhido = this.escolhido;
    this.escolhido = {};
    this.preferencias.aplicar(s.preferencias);
    const chaves = Object.keys(escolhido) as (keyof Preferencias)[];
    // Se não der para guardar na conta, fica a preferência que já estava nela.
    if (chaves.some((k) => escolhido[k] !== s.preferencias[k]))
      this.preferir(escolhido).catch(() => undefined);
    return s;
  }

  private encerrar(queryParams = {}): void {
    this.estado.set(null);
    this.consulta = Promise.resolve(null);
    void this.router.navigate(['/entrar'], { queryParams });
  }
}
