import {
  DadosEncontro,
  Encontro,
  FolhaEncontro,
  IdaAoClube,
  PainelClube,
} from '../app/features/clube/modelos';
import { MinhasAulas } from '../app/features/frequencia/modelos';
import { SemanaChampions } from '../app/features/tv/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { lerBanco, responder } from './api-simulada';
import { placarDe, segundaDe } from './champions';
import { Banco, bancoDeExemplos, bancoDaEscola, migrar, VERSAO_BANCO } from './dados';

let b: Banco;
const HOJE = hojeIso();
const chamar = <T = PainelClube>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const dados = (x: Partial<DadosEncontro> = {}): DadosEncontro => ({
  data: HOJE,
  inicio: '18:00',
  fim: '19:00',
  tema: 'Viagens',
  idioma: 'Inglês',
  professorId: 1,
  ...x,
});
const criar = (x: Partial<DadosEncontro> = {}): number => {
  chamar('POST', 'clube', dados(x));
  return b.encontros.at(-1)!.id;
};
/** Deixa o encontro com exatamente estes presentes. */
function registrar(id: number, presentes: number[], vencedores: number[] = []): FolhaEncontro {
  const atuais = chamar<FolhaEncontro>('GET', `clube/${id}`).presentes;
  for (const a of atuais)
    if (!presentes.includes(a.id)) chamar('DELETE', `clube/${id}/presencas/${a.id}`);
  for (const x of presentes)
    chamar('PUT', `clube/${id}/presencas/${x}`, { venceu: vencedores.includes(x) });
  return chamar<FolhaEncontro>('GET', `clube/${id}`);
}
const pontosDa = (turma: number) => placarDe(b, 'geral').turmas.find((t) => t.id === turma)!.pontos;
/** Quem está na turma. */
const da = (turma: number) =>
  b.turmas
    .find((t) => t.id === turma)!
    .vinculos.filter((v) => !v.fim)
    .map((v) => v.alunoId);

beforeEach(() => {
  b = bancoDeExemplos();
  b.championsPontos = [];
  b.encontros = [];
});

describe('pontos do Conversation Club', () => {
  it('cada presença vale 10 e cada vitória mais 5, para a turma do aluno', () => {
    entrar('secretaria');
    const id = criar();
    const [x, y] = da(1);
    const [z] = da(2);
    const f = registrar(id, [x, y, z], [y]);
    expect(f.encontro).toMatchObject({ registrado: true, presentes: 3 });
    expect([pontosDa(1), pontosDa(2)]).toEqual([25, 10]);
    const pessoa = placarDe(b, 'geral').pessoas[0];
    expect(pessoa.pontos).toBe(15);
  });

  it('corrigir ou excluir o encontro corrige a pontuação, sem somar de novo', () => {
    entrar('secretaria');
    const id = criar();
    const [x, y] = da(1);
    registrar(id, [x, y], [x]);
    registrar(id, [y]);
    expect(pontosDa(1)).toBe(10);
    chamar('DELETE', `clube/${id}`);
    expect(pontosDa(1)).toBe(0);
  });

  it('dois encontros na mesma semana somam', () => {
    entrar('secretaria');
    const [x] = da(1);
    registrar(criar(), [x]);
    registrar(criar({ inicio: '19:00', fim: '20:00' }), [x]);
    expect(pontosDa(1)).toBe(20);
    const semana = chamar<SemanaChampions>('GET', `champions/semanas/${HOJE}`);
    expect(semana.turmas.find((t) => t.id === 1)!.automaticos[0]).toEqual({
      ...{ criterioId: 1, quantidade: 2, pontos: 20 },
    });
  });

  it('mudar o valor não muda encontro já registrado', () => {
    entrar('secretaria');
    const [x, y] = da(1);
    const id = criar();
    registrar(id, [x]);
    chamar('PUT', 'champions/criterios/1', { nome: 'Presença', pontos: 50 });
    registrar(id, [x, y]);
    expect(pontosDa(1)).toBe(20);
    registrar(criar({ inicio: '19:00', fim: '20:00' }), [x]);
    expect(pontosDa(1)).toBe(70);
  });

  it('não se lança à mão nem se remove, a não ser em turma sem aluno', () => {
    entrar('secretaria');
    const lancar = (turma: number, quantidade: number) =>
      falha(() =>
        chamar('PUT', `champions/semanas/${HOJE}/turmas/${turma}`, {
          itens: [{ criterioId: 1, quantidade, alunoIds: [] }],
        }),
      );
    expect(lancar(1, 3)).toBe('pontos_do_clube');
    expect(falha(() => chamar('DELETE', 'champions/criterios/1'))).toBe('pontos_do_clube');
    b.turmas.find((t) => t.id === 2)!.vinculos = [];
    expect(lancar(2, 3)).toBe('aceitou');
    expect(pontosDa(2)).toBe(30);
  });

  it('quem muda de turma deixa os pontos na turma em que estava', () => {
    entrar('secretaria');
    const [x] = da(1);
    registrar(criar(), [x]);
    const v = b.turmas.find((t) => t.id === 1)!.vinculos.find((i) => i.alunoId === x && !i.fim)!;
    b.turmas.find((t) => t.id === 2)!.vinculos.push({ ...v });
    v.fim = HOJE;
    expect([pontosDa(1), pontosDa(2)]).toEqual([10, 0]);
  });
});

describe('encontros', () => {
  it('a presença não muda a frequência da turma', () => {
    entrar('direcao');
    const antes = JSON.stringify(chamar('GET', 'frequencia'));
    registrar(criar(), da(1));
    expect(JSON.stringify(chamar('GET', 'frequencia'))).toBe(antes);
  });

  it('pode ser marcado para depois, mas a presença só no dia', () => {
    entrar('secretaria');
    const id = criar({ data: somarDias(HOJE, 3) });
    expect(chamar('GET', 'clube').proximos.map((e) => e.id)).toEqual([id]);
    expect(falha(() => registrar(id, da(1)))).toBe('encontro_futuro');
  });

  it('busca em todas as turmas, e quem estuda dois idiomas pontua na do idioma do encontro', () => {
    entrar('secretaria');
    const id = criar();
    const ativas = b.turmas.filter((t) => t.situacao === 'ATIVA');
    const todos = new Set(ativas.flatMap((t) => da(t.id)));
    const { alunos } = chamar<FolhaEncontro>('GET', `clube/${id}`);
    expect(new Set(alunos.map((a) => a.id))).toEqual(todos);
    const espanhol = ativas.find((t) => t.idioma === 'Espanhol')!;
    const [x] = da(1);
    espanhol.vinculos.unshift({ ...espanhol.vinculos[0], alunoId: x, fim: null } as never);
    b.turmas.reverse();
    expect(registrar(id, [x]).presentes).toMatchObject([{ id: x, turmaId: 1 }]);
    expect(falha(() => registrar(id, [999]))).toBe('nao_encontrado');
  });

  it('marcar de novo não repete, e tirar o último volta a faltar a presença', () => {
    entrar('secretaria');
    const id = criar();
    const [x] = da(1);
    registrar(id, [x]);
    expect(registrar(id, [x]).presentes).toHaveLength(1);
    expect(registrar(id, []).encontro).toMatchObject({ registrado: false, presentes: 0 });
  });

  it('recusa horário trocado, professor de outro idioma e encontro repetido', () => {
    entrar('secretaria');
    criar();
    expect(falha(() => criar({ inicio: '20:00', fim: '19:00' }))).toBe('dados_invalidos');
    expect(falha(() => criar({ idioma: 'Alemão' }))).toBe('dados_invalidos');
    expect(falha(() => criar({ inicio: '18:30', fim: '19:30' }))).toBe('encontro_repetido');
  });

  it('com a presença salva, não vai para o futuro nem muda de idioma', () => {
    entrar('secretaria');
    const id = criar();
    registrar(id, da(1));
    const mudar = (x: Partial<DadosEncontro>) =>
      falha(() => chamar('PUT', `clube/${id}`, dados(x)));
    expect(mudar({ data: somarDias(HOJE, 1) })).toBe('encontro_com_presenca');
    expect(mudar({ tema: 'Filmes' })).toBe('aceitou');
    expect(b.encontros[0].presentes.length).toBeGreaterThan(0);
  });
});

describe('quem alcança', () => {
  it('o professor cria e marca só os encontros dele, e vê ali alunos de outras turmas', () => {
    entrar('secretaria');
    const outro = b.equipe.find(
      (c) => c.tipo === 'professores' && c.id !== 1 && c.ativo && c.idiomas.includes('Inglês'),
    )!;
    const alheio = criar({ professorId: outro.id });
    const meu = criar();
    entrar('professor');
    const { passados, professores } = chamar('GET', 'clube');
    expect(passados.map((e: Encontro) => e.id)).toEqual([meu]);
    expect(professores.map((p) => p.id)).toEqual([1]);
    expect(falha(() => chamar('GET', `clube/${alheio}`))).toBe('nao_encontrado');
    expect(falha(() => chamar('PUT', `clube/${alheio}/presencas/1`, { venceu: false }))).toBe(
      'nao_encontrado',
    );
    expect(falha(() => criar({ professorId: outro.id, inicio: '08:00', fim: '09:00' }))).toBe(
      'sem_permissao',
    );
    const { alunos } = chamar<FolhaEncontro>('GET', `clube/${meu}`);
    const minhas = b.turmas.filter((t) => t.professorId === 1).map((t) => t.id);
    expect(alunos.some((a) => !minhas.includes(a.turmaId))).toBe(true);
    // Só nome e turma, nada de contato.
    expect(Object.keys(alunos[0]).sort()).toEqual(['emoji', 'id', 'nome', 'turma', 'turmaId']);
  });

  it('o início de quem dá o encontro mostra os de hoje, os próximos e os sem presença', () => {
    entrar('secretaria');
    const outro = b.equipe.find(
      (c) => c.tipo === 'professores' && c.id !== 1 && c.ativo && c.idiomas.includes('Inglês'),
    )!;
    criar({ professorId: outro.id });
    const futuro = criar({ data: somarDias(HOJE, 30) });
    const hoje = criar();
    registrar(hoje, da(1));
    const esquecido = criar({ data: somarDias(HOJE, -2) });
    registrar(criar({ data: somarDias(HOJE, -1) }), da(1));
    criar({ data: somarDias(HOJE, -20) });
    entrar('professor');
    const { clube } = chamar<MinhasAulas>('GET', 'aulas/minhas');
    expect(clube.map((e) => e.id)).toEqual([esquecido, hoje, futuro]);
    expect(clube.map((e) => e.pendente)).toEqual([true, false, false]);
  });

  it('a ficha do aluno mostra a que encontros ele foi', () => {
    entrar('direcao');
    const [x, y] = da(1);
    registrar(criar(), [x], [x]);
    expect(chamar<IdaAoClube[]>('GET', `clube/alunos/${x}`)).toMatchObject([{ venceu: true }]);
    expect(chamar<IdaAoClube[]>('GET', `clube/alunos/${y}`)).toEqual([]);
  });
});

describe('quem já usava o sistema', () => {
  const antigo = () => {
    const v = bancoDaEscola() as Banco;
    v.versao = 30;
    delete (v as Partial<Banco>).encontros;
    for (const c of v.championsCriterios) delete c.origem;
    for (const r of Object.values(v.cargos))
      r.permissoes = r.permissoes.filter((p) => !p.startsWith('clube:'));
    return v;
  };
  afterEach(() => localStorage.clear());

  it('ganha o Conversation Club sem perder o que cadastrou, o acesso nem os pontos', () => {
    const v = antigo();
    v.sessoes = [{ id: 1 } as Banco['sessoes'][number]];
    v.sessao = 'x';
    v.championsPontos.push({
      id: 1,
      semana: segundaDe(HOJE),
      turmaId: v.turmas[0].id,
      criterioId: 1,
      quantidade: 4,
      alunoIds: [],
      pontos: 10,
      por: '',
      em: '',
    });
    v.livros[0].paginas = 150;
    localStorage.setItem('CCA_API_SIMULADA', JSON.stringify(v));
    b = lerBanco();
    expect(b).toMatchObject({ versao: VERSAO_BANCO, encontros: [], sessao: 'x' });
    expect(b.sessoes).toHaveLength(1);
    expect(b.livros[0].paginas).toBe(150);
    expect(pontosDa(v.turmas[0].id)).toBe(40);
    expect(b.championsCriterios.map((c) => c.origem)).toEqual(['PRESENCA', 'VENCEDOR', 'THEMATIC']);
    for (const r of Object.values(b.cargos)) expect(r.permissoes).toContain('clube:marcar');
  });

  it('forma de pontuar que a escola apagou volta com número novo', () => {
    const v = antigo();
    v.championsCriterios = v.championsCriterios.filter((c) => c.id === 3);
    const novo = migrar(v)!;
    expect(novo.championsCriterios.filter((c) => c.origem)).toHaveLength(3);
    expect(new Set(novo.championsCriterios.map((c) => c.id)).size).toBe(3);
  });

  it('o sistema da escola começa sem encontros', () =>
    expect(bancoDaEscola().encontros).toEqual([]));
});
