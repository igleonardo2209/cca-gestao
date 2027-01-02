import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lerBanco, responder } from './api-simulada';
import { Banco, bancoDeExemplos, bancoDaEscola, MARCADOR } from './dados';

const chamar = <T>(b: Banco, metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (b: Banco, conta: string) =>
  chamar<{ nome: string }>(b, 'POST', 'sessao', {
    email: `${conta}@demo.example`,
    senha: 'demo-cca-2027',
  });
/** Todo nome de pessoa, turma, evento e aviso inventado. */
const inventados = () => {
  const ex = bancoDeExemplos();
  return [
    ...[ex.alunos, ex.responsaveis, ex.equipe, ex.turmas].flatMap((l) => l.map((x) => x.nome)),
    ...ex.eventos.filter((e) => !/FERIADO|RECESSO/.test(e.tipo)).map((e) => e.titulo),
    ...ex.comunicados.map((c) => c.titulo),
    ...ex.avisosTv.map((a) => a.texto),
  ];
};
const guardar = (b: Banco) => localStorage.setItem(MARCADOR, JSON.stringify(b));
beforeEach(() => {
  localStorage.clear();
  localStorage['CCA_EXEMPLOS'] = 'escola';
});
afterEach(() => localStorage.clear());

describe('primeira vez', () => {
  it('traz só o que é da escola', () => {
    const b = bancoDaEscola();
    const tudo = JSON.stringify(b);
    for (const nome of inventados()) expect(tudo, nome).not.toContain(`"${nome}"`);
    expect(b.turmas).toHaveLength(46);
    expect(b.turmas[0]).toMatchObject({ codigo: 'T001', nome: 'NEVADA' });
    expect(b.equipe.map((c) => c.nome)).toEqual([
      'Direção CCA',
      'Coordenação CCA',
      'Secretaria CCA',
      'Amanda',
      'Ana Clara',
      'Bia',
      'Melissa',
      'Deusene',
      'Coordenador/Professor CCA',
      'Administrador CCA',
    ]);
    expect(b.equipe[3].codigo).toBe('PROF001');
    for (const lista of [
      'alunos',
      'responsaveis',
      'aulas',
      'planos',
      'avaliacoes',
      'notas',
    ] as const)
      expect(b[lista], lista).toEqual([]);
    for (const lista of [
      'resultados',
      'contratos',
      'championsPontos',
      'backups',
      'acessos',
    ] as const)
      expect(b[lista], lista).toEqual([]);
    expect(b.livros.every((l) => l.paginas === null)).toBe(true);
    // Livros, critérios e feriados são da escola.
    expect(b.livros.find((l) => l.nome === 'Passages 1')!.ativo!.criterios).toHaveLength(5);
    expect(b.eventos.length).toBeGreaterThan(20);
  });

  it('os sete acessos prontos continuam, e o de professor mostra as turmas de Amanda', () => {
    const b = bancoDaEscola();
    expect(chamar<unknown[]>(b, 'GET', 'demo/contas')).toHaveLength(7);
    for (const conta of ['direcao', 'coordenacao', 'secretaria'])
      expect(entrar(b, conta).nome).toMatch(/ CCA$/);
    expect(entrar(b, 'professor').nome).toBe('Amanda');
    expect(chamar<unknown[]>(b, 'GET', 'turmas')).toHaveLength(13);
    // Vê a escola toda, e nenhuma turma é dele até alguém colocar.
    expect(entrar(b, 'coordenador.professor').nome).toBe('Coordenador/Professor CCA');
    expect(chamar<unknown[]>(b, 'GET', 'turmas')).toHaveLength(46);
  });

  it('quem já usava o sistema da escola ganha o acesso de Coordenador/Professor uma vez só', () => {
    const b = bancoDaEscola();
    b.versao = 31;
    b.equipe = b.equipe.filter((c) => c.nome !== 'Coordenador/Professor CCA');
    b.usuarios = b.usuarios.filter((u) => u.cargo !== 'COORDENACAO_PROFESSOR');
    b.turmas[0].nome = 'Mudada pela escola';
    guardar(b);
    const n = lerBanco();
    expect(n.turmas[0].nome).toBe('Mudada pela escola');
    expect(entrar(n, 'coordenador.professor').nome).toBe('Coordenador/Professor CCA');
    guardar(n);
    expect(lerBanco()).toEqual(n);
  });

  it('o primeiro aluno recebe o primeiro código', () => {
    expect(bancoDaEscola().proximoAluno).toBe(1);
  });
});

describe('quem já usava a demonstração', () => {
  const publicado = () => {
    const b = bancoDeExemplos();
    b.versao = 29;
    for (const c of Object.values(b.cargos))
      c.permissoes = c.permissoes.filter((p) => !p.startsWith('gerador'));
    return b;
  };

  it('perde os exemplos e fica com o que cadastrou', () => {
    const b = publicado();
    const professor = { ...structuredClone(b.equipe[0]), id: 50, nome: 'Professor novo' };
    b.equipe.push(professor);
    b.alunos.push({
      ...structuredClone(b.alunos[0]),
      id: 25,
      codigo: 'CCA0025',
      nome: 'Aluno novo',
    });
    b.proximoAluno = 26;
    const turma = {
      ...structuredClone(b.turmas[0]),
      id: 40,
      nome: 'Turma nova',
      professorId: 50,
      vinculos: [1, 25].map((alunoId) => ({ ...b.turmas[0].vinculos[0], alunoId })),
    };
    b.turmas.push(turma);
    const aula = b.aulas.find((a) => a.turmaId === 1)!;
    const presenca = { situacao: 'PRESENTE' as const, justificativa: '' };
    b.aulas.push({
      ...structuredClone(aula),
      turmaId: 40,
      presencas: [1, 25].map((alunoId) => ({ alunoId, ...presenca })),
      entregas: [],
    });
    const evento = b.eventos[0];
    b.eventos.push(
      { ...evento, id: 900, tipo: 'THEMATIC', titulo: 'Só do exemplo', turmaIds: [1] },
      { ...evento, id: 901, tipo: 'THEMATIC', titulo: 'Das duas', turmaIds: [1, 40] },
    );
    guardar(b);

    const n = lerBanco();
    expect(n.alunos.map((a) => a.nome)).toEqual(['Aluno novo']);
    expect(n.proximoAluno).toBe(26);
    expect(n.turmas).toHaveLength(47);
    const nova = n.turmas.find((t) => t.nome === 'Turma nova')!;
    expect(nova.vinculos.map((v) => v.alunoId)).toEqual([25]);
    expect(n.aulas).toHaveLength(1);
    expect(n.aulas[0].presencas.map((p) => p.alunoId)).toEqual([25]);
    expect(n.equipe.map((c) => c.nome)).toContain('Professor novo');
    expect(n.equipe.map((c) => c.nome)).not.toContain('Daniel Nunes');
    expect(n.eventos.some((e) => e.titulo === 'Só do exemplo')).toBe(false);
    expect(n.eventos.find((e) => e.titulo === 'Das duas')!.turmaIds).toEqual([40]);
    expect(n.cargos.PROFESSOR.permissoes).toContain('gerador:ver');
    expect(n.sessao).toBeNull();
    // Aberto de novo, nada muda.
    guardar(n);
    expect(lerBanco()).toEqual(n);
  });

  it('turma de exemplo renomeada fica, com quem dá aula nela', () => {
    const b = publicado();
    b.turmas[0].nome = 'Turma da escola';
    guardar(b);
    const n = lerBanco();
    const turma = n.turmas.find((t) => t.nome === 'Turma da escola')!;
    expect(turma.vinculos).toEqual([]);
    expect(n.equipe.some((c) => c.id === turma.professorId)).toBe(true);
    expect(entrar(n, 'professor').nome).toBe('Daniel Nunes');
  });

  it('turma que a escola já tinha criado com o mesmo nome não é repetida', () => {
    const b = publicado();
    Object.assign(b.turmas[1], { emoji: '⭐', nome: 'Nevada' });
    guardar(b);
    expect(lerBanco().turmas.filter((t) => /^nevada$/i.test(t.nome))).toHaveLength(1);
  });
});
