import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AvisosService } from './avisos.service';
import { ErroApi } from './erros';
import { RegistroDeErros } from './registro-de-erros';
import { SessaoService } from './sessao.service';

describe('defeito inesperado', () => {
  const erro = vi.fn();
  const post = vi.fn(() => of(null));
  let r: RegistroDeErros;
  let logado: object | null;

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-03-10T12:00:00Z') });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    erro.mockClear();
    post.mockClear();
    logado = {};
    TestBed.configureTestingModule({
      providers: [
        RegistroDeErros,
        { provide: AvisosService, useValue: { erro } },
        { provide: HttpClient, useValue: { post } },
        { provide: SessaoService, useValue: { atual: () => logado } },
      ],
    });
    r = TestBed.inject(RegistroDeErros);
  });
  afterEach(() => vi.useRealTimers());
  const mostrado = () => (erro.mock.calls.at(-1)?.[0] as ErroApi | undefined)?.problema.codigo;

  it('avisa a pessoa e conta ao servidor, sem repetir a cada instante', () => {
    r.handleError(new TypeError('x'));
    r.handleError(new TypeError('x'));
    expect(mostrado()).toBe('tela');
    expect(erro).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61_000);
    r.handleError(new TypeError('x'));
    expect(erro).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenCalledTimes(2);
  });
  it('resposta da API que ninguém tratou aparece com o motivo dela', () => {
    r.handleError(new ErroApi({ status: 409, codigo: 'conflito' }));
    expect(mostrado()).toBe('conflito');
  });
  it('internet caída avisa a pessoa, mas não é falha do sistema', () => {
    r.handleError(new ErroApi({ status: 0, codigo: 'rede' }));
    expect(mostrado()).toBe('rede');
    expect(post).not.toHaveBeenCalled();
  });
  it('sessão terminada já tem a própria tela', () => {
    r.handleError(new ErroApi({ status: 401, codigo: 'sessao_expirada' }));
    expect(erro).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
  it('queixa do navegador e extensão instalada não assustam ninguém', () => {
    r.handleError(new Error('ResizeObserver loop completed with undelivered notifications.'));
    const e = new Error('x');
    e.stack = 'Error: x\n at chrome-extension://abc/a.js:1:1';
    r.handleError(e);
    expect(erro).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });
  it('sem ninguém dentro do sistema, só avisa', () => {
    logado = null;
    r.handleError(new TypeError('x'));
    expect(erro).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
  });
});
