import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PainelNotas } from '../app/features/avaliacoes/modelos';
import { lerBanco, responder } from './api-simulada';
import { Banco, bancoDaEscola, bancoInicial, MARCADOR, VERSAO_BANCO } from './dados';
import { totais, situacoesDe } from './frequencia';
import { resultadosDoAluno } from './notas';
import { diaSemAula } from './calendario';
import { AVISO_TESTE, comTurmasDeTeste } from './turmas-de-teste';

const deTeste = (b: Banco) => b.turmas.filter((t) => t.nome.startsWith('Teste '));
const entrar = (b: Banco, conta: string) =>
  responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const guardar = (b: Banco) => localStorage.setItem(MARCADOR, JSON.stringify(b));

beforeEach(() => localStorage.clear());
afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe('turmas de teste', () => {
  it('uma turma para cada livro com avaliação, e as da escola iguais', () => {
    const b = bancoInicial();
    const livros = b.livros.filter((l) => l.ativo);
    expect(livros).toHaveLength(20);
    expect(
      deTeste(b)
        .map((t) => t.livroId)
        .sort(),
    ).toEqual(livros.map((l) => l.id).sort());
    const escola = bancoDaEscola();
    expect(b.turmas.slice(0, 46).map((t) => [t.nome, t.professorId, t.vinculos])).toEqual(
      escola.turmas.map((t) => [t.nome, t.professorId, t.vinculos]),
    );
    expect(b.equipe.map((c) => c.nome)).toEqual(escola.equipe.map((c) => c.nome));
  });

  it('100 alunos marcados como fictícios, sem nome, código nem número repetido', () => {
    const b = bancoInicial();
    expect(b.alunos).toHaveLength(100);
    for (const c of ['id', 'codigo', 'nome'] as const)
      expect(new Set(b.alunos.map((a) => a[c])).size, c).toBe(100);
    expect(b.alunos.every((a) => a.observacao === AVISO_TESTE && /Teste/.test(a.nome))).toBe(true);
    expect(b.proximoAluno).toBe(101);
    expect(new Set(b.responsaveis.map((r) => r.id)).size).toBe(b.responsaveis.length);
    expect(new Set(b.avaliacoes.map((a) => a.id)).size).toBe(b.avaliacoes.length);
  });

  it('nenhum professor com duas turmas no mesmo horário', () => {
    const b = bancoInicial();
    const vistos = deTeste(b).flatMap((t) =>
      t.horarios.map((h) => `${t.professorId} ${h.dia} ${h.inicio}`),
    );
    expect(new Set(vistos).size).toBe(vistos.length);
  });

  it('em toda turma há quem vá bem, quem esteja em recuperação e quem falte demais', () => {
    const b = bancoInicial();
    for (const t of deTeste(b)) {
      const [bom, regular, mal, recuperado, faltoso] = t.vinculos.map(({ alunoId }) => ({
        ...resultadosDoAluno(b, t, alunoId).livro,
        ...totais(b, situacoesDe(b, b.aulas, alunoId)),
        situacao: resultadosDoAluno(b, t, alunoId).livro.situacao,
      }));
      expect(bom.media, t.nome).toBeGreaterThan(80);
      expect(bom.percentual, t.nome).toBe(100);
      expect(regular.justificadas, t.nome).toBeGreaterThan(0);
      expect(regular.faltas, t.nome).toBeGreaterThan(0);
      expect(regular.alerta, t.nome).toBe(false);
      expect(mal.situacao, t.nome).toBe('EM_RECUPERACAO');
      expect(recuperado.situacao, t.nome).not.toBe('EM_RECUPERACAO');
      expect(faltoso.alerta, t.nome).toBe(true);
      expect(faltoso.situacao, t.nome).not.toBe('EM_RECUPERACAO');
    }
  });

  it('nota dentro do que o critério vale, e chamada só em dia de aula', () => {
    const b = bancoInicial();
    const maximo = new Map(b.avaliacoes.map((a) => [a.id, a.maximo]));
    for (const n of b.notas)
      for (const x of n.tentativas) {
        expect(x.valor).toBeGreaterThanOrEqual(0);
        expect(x.valor).toBeLessThanOrEqual(maximo.get(n.avaliacaoId)!);
      }
    for (const a of b.aulas)
      expect(
        diaSemAula(
          b,
          b.turmas.find((t) => t.id === a.turmaId)!,
          a.data,
        ),
        a.data,
      ).toBe(false);
  });

  it('três turmas já têm todas as notas, para testar o fechamento', () => {
    const b = bancoInicial();
    const prontas = deTeste(b).filter(
      (t) => resultadosDoAluno(b, t, t.vinculos[0].alunoId).livro.situacao === 'MEDIA_ATINGIDA',
    );
    expect(prontas.map((t) => t.nome)).toEqual([
      'Teste Interchange Intro',
      'Teste Guess What I',
      'Teste Espacio Joven A1',
    ]);
  });

  it('os acessos de professor veem turmas de teste nas notas', () => {
    const b = bancoInicial();
    entrar(b, 'professor');
    const painel = responder(b, 'GET', '/api/notas', null) as PainelNotas;
    expect(painel.turmas.filter((t) => t.media !== null)).toHaveLength(5);
    expect(painel.recuperacao.length).toBeGreaterThanOrEqual(5);
  });

  it('em janeiro as chamadas do ano anterior continuam dentro de um ano letivo', () => {
    vi.useFakeTimers({ now: new Date('2027-01-12T15:00:00'), toFake: ['Date'] });
    const b = bancoInicial();
    expect(b.anos.map((a) => a.ano)).toEqual([2026, 2027, 2028]);
    expect(b.aulas.length).toBeGreaterThan(250);
    expect(b.aulas.every((a) => b.anos.some((x) => x.inicio <= a.data && x.fim >= a.data))).toBe(
      true,
    );
  });
});

describe('quem já usava o link', () => {
  it('ganha as turmas de teste uma vez, sem perder o que fez', () => {
    const b = bancoDaEscola();
    b.versao = 32;
    b.turmas[0].nome = 'Mudada pela escola';
    b.cargos.COORDENACAO_PROFESSOR.permissoes = ['alunos:ver'];
    guardar(b);
    const n = lerBanco();
    expect(n.versao).toBe(VERSAO_BANCO);
    expect(n.turmas[0].nome).toBe('Mudada pela escola');
    expect(n.cargos.COORDENACAO_PROFESSOR.permissoes).toEqual(['alunos:ver', 'solicitacoes:ver']);
    expect(deTeste(n)).toHaveLength(20);
    n.turmas = n.turmas.filter((t) => !t.nome.startsWith('Teste '));
    guardar(n);
    expect(deTeste(lerBanco())).toHaveLength(0);
  });

  it('não repete turma nem aluno, e respeita os horários e códigos em uso', () => {
    const b = comTurmasDeTeste(bancoDaEscola());
    expect(comTurmasDeTeste(b).turmas).toHaveLength(66);
    const c = bancoDaEscola();
    c.proximoAluno = 40;
    c.turmas[0].horarios = [{ dia: 1, inicio: '14:30', fim: '15:00' }];
    comTurmasDeTeste(c);
    expect(c.alunos[0]).toMatchObject({ id: 40, codigo: 'CCA0040' });
    const primeira = deTeste(c)[0];
    expect(primeira.professorId).toBe(c.turmas[0].professorId);
    expect(primeira.horarios[0]).toMatchObject({ dia: 2, inicio: '14:00' });
  });
});
