import { HttpRequest, HttpResponse } from '@angular/common/http';
import { filter, firstValueFrom, of } from 'rxjs';
import { lacunas, Livro, LivroEnviado, provasDoLivro } from '../app/features/materiais/modelos';
import { Lancamento } from '../app/features/avaliacoes/modelos';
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
  it('cada livro tem uma prova por lacuna do boletim', () => {
    const provas = (nome: string) =>
      provasDoLivro(b.livros.find((l) => l.nome === nome)!.ativo).join(' ');
    expect(provas('Interchange 1')).toBe('1-2 3-4 5-6 7-8 9-10 11-12 13-14 15-16');
    expect(provas('Passages 2').split(' ')).toHaveLength(12);
    for (const l of b.livros.filter((x) => x.ativo)) {
      const esperado =
        l.colecao === 'Pippa and Pop'
          ? 0
          : lacunas(l.ativo!.unidades, l.ativo!.unidadesPorProva).length;
      expect([l.nome, provasDoLivro(l.ativo).length]).toEqual([l.nome, esperado]);
    }
  });
  it('a prova entra só na lacuna que existe, sem mexer no livro nem nas outras', () => {
    const prova = (metodo: string, n: string, corpo: unknown = null) =>
      responder(b, metodo, `/api/livros/1/provas/${n}`, corpo);
    pdf('PUT', PDF);
    prova('PUT', '1-2', { ...PDF, nome: 'a.pdf' });
    prova('PUT', '15-16', { ...PDF, nome: 'b.pdf' });
    expect(() => prova('PUT', '2-3', PDF)).toThrow();
    expect(() => prova('PUT', '17-18', PDF)).toThrow();
    expect(() => prova('GET', '3-4')).toThrow();
    prova('DELETE', '1-2');
    const livro = b.livros.find((l) => l.id === 1)!;
    expect(Object.keys(livro.provasPdf!)).toEqual(['15-16']);
    expect(livro.pdf?.nome).toBe('livro.pdf');
    pdf('DELETE');
    expect(livro.pdf).toBeNull();
    pdf('PUT', PDF);
    entrar('professor');
    expect(prova('GET', '15-16')).toBe(1);
    expect(() => prova('PUT', '1-2', PDF)).toThrow();
    expect(() => prova('DELETE', '15-16')).toThrow();
  });
  it('o gabarito fica ao lado da prova, sem se misturar com ela', () => {
    const rota = (parte: string, metodo: string, corpo: unknown = null, n = '1-2') =>
      responder(b, metodo, `/api/livros/1/${parte}/${n}`, corpo);
    const daTurma = () => {
      const t = b.turmas.find((x) => x.livroId === 1 && x.situacao === 'ATIVA')!;
      return responder(b, 'GET', `/api/turmas/${t.id}/notas/1`, null) as Lancamento;
    };
    expect(daTurma()).toMatchObject({ livroId: 1, temGabarito: false });
    rota('gabaritos', 'PUT', { ...PDF, nome: 'respostas.pdf' });
    expect(() => rota('provas', 'GET')).toThrow();
    expect(() => rota('gabaritos', 'PUT', PDF, '2-3')).toThrow();
    expect(() => rota('gabaritos', 'PATCH', { primeira: 2 })).toThrow();
    rota('provas', 'PUT', PDF);
    rota('provas', 'DELETE');
    expect(b.livros.find((l) => l.id === 1)!.gabaritosPdf!['1-2'].nome).toBe('respostas.pdf');
    expect(daTurma().temGabarito).toBe(true);
    // Salvar o livro não perde o gabarito.
    const { ativo, ...l } = responder(b, 'GET', '/api/livros/1', null) as Livro;
    const envio = { ...l, avaliacao: ativo, ativar: false } as unknown as LivroEnviado;
    const salvo = responder(b, 'PUT', '/api/livros/1', envio) as Livro;
    expect(Object.keys(salvo.gabaritosPdf!)).toEqual(['1-2']);
    entrar('professor');
    expect(rota('gabaritos', 'GET')).toBe(1);
    expect(() => rota('gabaritos', 'PUT', PDF)).toThrow();
    expect(() => rota('gabaritos', 'DELETE')).toThrow();
  });
  it('a coordenação vê, mas só a secretaria e a direção enviam e removem', () => {
    pdf('PUT', PDF);
    entrar('coordenacao');
    expect(pdf('GET')).toBe(1);
    expect(() => pdf('PUT', PDF)).toThrow();
    expect(() => pdf('DELETE')).toThrow();
    entrar('secretaria');
    pdf('PUT', PDF);
    pdf('DELETE');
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
