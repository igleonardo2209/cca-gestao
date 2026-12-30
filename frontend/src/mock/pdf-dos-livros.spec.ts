import { HttpRequest, HttpResponse } from '@angular/common/http';
import { filter, firstValueFrom, of } from 'rxjs';
import { Livro, LivroEnviado } from '../app/features/materiais/modelos';
import { apiSimulada, lerBanco, responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

const PDF = { nome: 'livro.pdf', tamanho: 2000, inicio: '%PDF-1.7' };

describe('PDF dos livros', () => {
  let b: Banco;
  const entrar = (conta: string) =>
    responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
  const pdf = (metodo: string, corpo: unknown = null) =>
    responder(b, metodo, '/api/livros/1/pdf', corpo);
  beforeEach(() => {
    b = bancoDeExemplos();
    entrar('direcao');
  });

  it('recusa o que não é PDF ou passa do limite', () => {
    expect(() => pdf('PUT', { ...PDF, inicio: 'MZ' })).toThrow();
    expect(() => pdf('PUT', { ...PDF, nome: 'livro.exe' })).toThrow();
    expect(() => pdf('PUT', { ...PDF, tamanho: 101 * 1024 * 1024 })).toThrow();
    expect(() => pdf('GET')).toThrow();
  });
  it('salvar os dados do livro não perde o PDF', () => {
    pdf('PUT', PDF);
    pdf('PATCH', { primeira: 7 });
    const { ativo, ...l } = responder(b, 'GET', '/api/livros/1', null) as Livro;
    const envio = { ...l, avaliacao: ativo, ativar: false } as unknown as LivroEnviado;
    expect((responder(b, 'PUT', '/api/livros/1', envio) as Livro).pdf).toEqual({
      nome: 'livro.pdf',
      tamanho: 2000,
      primeira: 7,
    });
  });
  it('professor abre, mas não envia nem remove', () => {
    pdf('PUT', PDF);
    entrar('professor');
    expect(pdf('GET')).toBe(1);
    expect(() => pdf('PUT', PDF)).toThrow();
    expect(() => pdf('DELETE')).toThrow();
  });
});

it('duas chamadas ao mesmo tempo não apagam o registro uma da outra', async () => {
  localStorage.clear();
  localStorage.setItem('CCA_EXEMPLOS', '1');
  const chamar = (metodo: 'GET' | 'POST', url: string, corpo: unknown = null) =>
    firstValueFrom(
      apiSimulada(new HttpRequest<unknown>(metodo as 'POST', url, corpo), () => of()).pipe(
        filter((e) => e instanceof HttpResponse),
      ),
    );
  await chamar('POST', '/api/sessao', { email: 'direcao@demo.example', senha: 'demo-cca-2027' });
  await Promise.all([1, 2, 3].map((n) => chamar('GET', `/api/alunos/${n}`)));
  const rotas = lerBanco()
    .auditoria.filter((x) => x.acao === 'CONSULTOU')
    .map((x) => x.rota);
  for (const n of [1, 2, 3]) expect(rotas).toContain(`/alunos/${n}`);
  localStorage.clear();
});
