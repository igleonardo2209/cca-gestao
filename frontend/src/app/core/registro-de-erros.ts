import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { ambiente } from '../config/ambiente';
import { AvisosService } from './avisos.service';
import { ErroApi, ResumoDoErro, resumoDoErro, telaSemNumeros } from './erros';
import { SessaoService } from './sessao.service';
import { versaoNovaACaminho } from './versao-nova';

const MINUTO = 60_000;
const MAXIMO = 30;
/** Estas não são defeito: a internet da pessoa caiu ou a sessão dela terminou. */
const DA_PESSOA = ['rede', 'sessao_expirada'];
/** Queixa do navegador que não atrapalha ninguém, e extensões instaladas nele. */
const ALHEIO = /ResizeObserver loop|(chrome|moz|safari-web)-extension:/;

/** Último recurso, para o que ninguém tratou: avisa a pessoa, registra e conta ao servidor. */
@Injectable()
export class RegistroDeErros implements ErrorHandler {
  private readonly injetor = inject(Injector);
  private readonly enviados = new Map<string, number>();
  private total = 0;
  private avisadoEm = 0;

  handleError(erro: unknown): void {
    const causa = (erro as { rejection?: unknown } | null)?.rejection ?? erro;
    if (causa instanceof Error && ALHEIO.test(`${causa.message} ${causa.stack}`)) return;
    const resumo = resumoDoErro(erro);
    console.error('[cca]', ambiente.demonstracao ? erro : resumo);
    if (versaoNovaACaminho()) return;
    // Os serviços são pedidos só agora: eles também podem falhar ao nascer.
    try {
      this.avisar(causa, resumo.codigo);
      if (!DA_PESSOA.includes(resumo.codigo ?? '')) this.enviar(resumo);
    } catch {
      // Sem eles, fica o registro do navegador.
    }
  }

  /** Uma falha que se repete não prende o aviso na tela. */
  private avisar(causa: unknown, codigo?: string): void {
    if (codigo === 'sessao_expirada' || Date.now() - this.avisadoEm < MINUTO / 4) return;
    this.avisadoEm = Date.now();
    const daApi = causa instanceof ErroApi || causa instanceof HttpErrorResponse;
    this.injetor
      .get(AvisosService)
      .erro(daApi ? causa : new ErroApi({ status: 500, codigo: 'tela' }));
  }

  /** A mesma falha vai no máximo uma vez por minuto: uma que se repete não inunda o servidor. */
  private enviar(resumo: ResumoDoErro): void {
    const corpo = { ...resumo, tela: telaSemNumeros(location.pathname) };
    const chave = JSON.stringify({ ...corpo, correlacao: null });
    const agora = Date.now();
    if (this.total >= MAXIMO || agora - (this.enviados.get(chave) ?? 0) < MINUTO) return;
    if (!this.injetor.get(SessaoService).atual()) return;
    this.enviados.set(chave, agora);
    this.total += 1;
    this.injetor
      .get(HttpClient)
      .post('/api/erros', corpo)
      .subscribe({ error: () => undefined });
  }
}
