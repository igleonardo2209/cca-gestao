import { beforeEach, describe, expect, it } from 'vitest';
import type { PainelGerador } from '../app/features/gerador/modelos';
import { emojiValido } from '../app/features/turmas/emoji';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, bancoDaEscola } from './dados';
import { feriadosDe } from './eventos-iniciais';
import { LIVRO_A_DEFINIR } from '../app/features/materiais/modelos';
import { turmasDaEscola } from './turmas-escola';

let b: Banco;
const chamar = <T = PainelGerador>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (f: () => unknown): string => {
  try {
    f();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
beforeEach(() => {
  b = bancoDaEscola();
});

describe('turmas da escola', () => {
  const daEscola = () => b.turmas;
  it('46 turmas, cada uma com o professor do arquivo da escola', () => {
    const porProfessor = new Map<string, string[]>();
    for (const t of daEscola()) {
      const nome = b.equipe.find((c) => c.id === t.professorId)!.nome;
      porProfessor.set(nome, [...(porProfessor.get(nome) ?? []), t.nome]);
    }
    expect([...porProfessor].map(([p, t]) => [p, t.length])).toEqual([
      ['Amanda', 13],
      ['Ana Clara', 5],
      ['Bia', 9],
      ['Melissa', 16],
      ['Deusene', 3],
    ]);
    expect(porProfessor.get('Deusene')).toEqual(['MÉXICO', 'BARCELONA', 'CHILE']);
    expect(daEscola().every((t) => emojiValido(t.emoji))).toBe(true);
    const nomes = b.turmas.map((t) => t.nome.toLocaleLowerCase('pt'));
    expect(new Set(nomes).size).toBe(nomes.length);
  });

  it('livro, horário e alunos ficam em branco até a secretaria completar', () => {
    entrar('secretaria');
    const nevada = daEscola()[0];
    expect(nevada).toMatchObject({ nome: 'NEVADA', horarios: [], vinculos: [] });
    expect(b.livros.find((l) => l.id === nevada.livroId)!.nome).toBe(LIVRO_A_DEFINIR);
    const { nome, emoji, idioma, professorId, ano, capacidade } = nevada;
    const dados = { nome, emoji, idioma, professorId, ano, capacidade };
    const horarios = [{ dia: 1, inicio: '08:00', fim: '09:30' }];
    chamar('PUT', `turmas/${nevada.id}`, { ...dados, livroId: 2, horarios });
    expect(b.turmas.find((t) => t.id === nevada.id)).toMatchObject({ livroId: 2, horarios });
  });
});

it('feriados móveis e do Distrito Federal', () => {
  const datas = (ano: number) =>
    Object.fromEntries(feriadosDe(ano).map((f) => [f.titulo, f.inicio]));
  expect(datas(2027)).toMatchObject({
    'Sexta-feira Santa': '2027-03-26',
    'Corpus Christi': '2027-05-27',
    'Dia do Evangélico (DF)': '2027-11-30',
    Carnaval: '2027-02-09',
  });
  expect(datas(2026)['Sexta-feira Santa']).toBe('2026-04-03');
});

describe('gerador de documentos', () => {
  beforeEach(() => {
    b = bancoDeExemplos();
    turmasDaEscola(b);
  });
  const material = { nome: 'Cartolina', quantidade: '3', professor: 'Bia' };
  it('todos os cargos alcançam; o professor só com as próprias turmas e alunos', () => {
    for (const conta of ['direcao', 'coordenacao', 'secretaria']) {
      entrar(conta);
      expect(chamar('GET', 'gerador').turmas).toHaveLength(52);
    }
    entrar('professor');
    const p = chamar('GET', 'gerador');
    expect(p.turmas.map((t) => t.nome)).toEqual(['Argentina', 'Colômbia', 'Jordânia']);
    expect(p.alunos.length).toBeLessThan(b.alunos.length);
  });

  it('calendário impresso não leva assunto interno nem evento de uma turma só', () => {
    entrar('direcao');
    const nomes = chamar('GET', 'gerador').eventos.map((e) => e.nome);
    expect(nomes).toContain('Reunião de pais e responsáveis');
    expect(nomes).not.toContain('Reunião pedagógica');
    expect(nomes.some((n) => n.startsWith('Thematic Class'))).toBe(false);
  });

  it('a turma leva a pontuação com que começou o livro, mesmo que o livro mude depois', () => {
    entrar('direcao');
    const livro = b.livros.find((l) => l.id === 1)!;
    const antes = structuredClone(livro.ativo!);
    livro.ativo = { ...antes, versao: antes.versao + 1, mediaMinima: 70 };
    const p = chamar('GET', 'gerador');
    expect(p.livros.find((l) => l.id === 1)!.avaliacao!.mediaMinima).toBe(70);
    expect(p.turmas.find((t) => t.nome === 'Colômbia')!.avaliacao).toEqual(antes);
  });

  it('materiais: a equipe vê, e o professor só apaga o que pediu', () => {
    entrar('secretaria');
    expect(falha(() => chamar('POST', 'gerador/materiais', { ...material, nome: ' ' }))).toBe(
      'dados_invalidos',
    );
    chamar('POST', 'gerador/materiais', material);
    entrar('professor');
    chamar('POST', 'gerador/materiais', { ...material, nome: 'Cola' });
    expect(chamar('GET', 'gerador').materiais.map((m) => [m.nome, m.podeMudar])).toEqual([
      ['Cartolina', false],
      ['Cola', true],
    ]);
    expect(falha(() => chamar('DELETE', 'gerador/materiais/1'))).toBe('sem_permissao');
    expect(chamar('DELETE', 'gerador/materiais/2').materiais).toHaveLength(1);
  });

  it('livros: confere datas, e o professor não vê aluno de outra turma', () => {
    entrar('secretaria');
    const pedido = { alunoId: 5, livroId: 2, chegada: '', entrega: '' };
    expect(falha(() => chamar('POST', 'gerador/livros', { ...pedido, alunoId: 999 }))).toBe(
      'dados_invalidos',
    );
    chamar('POST', 'gerador/livros', pedido);
    const datas = { chegada: '2027-02-10', entrega: '2027-02-09' };
    expect(falha(() => chamar('PUT', 'gerador/livros/1', { ...pedido, ...datas }))).toBe(
      'dados_invalidos',
    );
    datas.entrega = '2027-02-12';
    expect(chamar('PUT', 'gerador/livros/1', { ...pedido, ...datas }).pedidos).toMatchObject([
      { aluno: 'Érica Lima', livro: 'Interchange 1', ...datas },
    ]);
    entrar('professor');
    expect(chamar('GET', 'gerador').pedidos).toEqual([]);
    expect(falha(() => chamar('DELETE', 'gerador/livros/1'))).toBe('nao_encontrado');
    expect(falha(() => chamar('POST', 'gerador/livros', pedido))).toBe('dados_invalidos');
  });
});
