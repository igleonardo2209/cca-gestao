import { quadrosDe } from '../app/features/tv/quadros';
import {
  AjustesTv,
  ControleTv,
  ItemSemana,
  SemanaChampions,
  TelaTv,
  trimestreDe,
} from '../app/features/tv/modelos';
import { ComSenha } from '../app/features/usuarios/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { conferirSessoes } from './acessos';
import { responder } from './api-simulada';
import { doisNomes, segundaDe } from './champions';
import { Banco, bancoDeExemplos } from './dados';

const HOJE = hojeIso();
const SEMANA = segundaDe(HOJE);
let b: Banco;
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', {
    email: conta === 'ccapainelrecep' ? conta : `${conta}@demo.example`,
    senha: 'demo-cca-2027',
  });
const falha = (f: () => unknown): string => {
  try {
    f();
  } catch (e) {
    return (e as { codigo: string }).codigo;
  }
  return 'passou';
};
const tela = () => chamar<TelaTv>('GET', 'tv');
const lancar = (turma: number, itens: Partial<ItemSemana>[], semana = HOJE) =>
  chamar<SemanaChampions>('PUT', `champions/semanas/${semana}/turmas/${turma}`, {
    itens: itens.map((i) => ({ criterioId: 1, quantidade: 0, alunoIds: [], ...i })),
  });

beforeEach(() => {
  b = bancoDeExemplos();
  b.championsPontos = [];
  // O Conversation Club tem testes próprios; aqui, as três formas são lançadas à mão.
  b.encontros = [];
  for (const c of b.championsCriterios) delete c.origem;
});

describe('conta da TV', () => {
  it('vê só a tela e não alcança mais nada, nem o que os outros cargos têm em comum', () => {
    const s = entrar('ccapainelrecep') as { permissoes: object };
    expect(s.permissoes).toEqual({ 'tv:exibir': 'TODOS' });
    expect(tela().hoje).toBe(HOJE);
    for (const url of [
      'painel',
      'mural',
      'notificacoes',
      'conta/seguranca',
      'arquivos/1',
      'livros',
    ])
      expect(
        falha(() => chamar('GET', url)),
        url,
      ).toBe('sem_permissao');
    expect(falha(() => chamar('PUT', 'conta/senha', {}))).toBe('sem_permissao');
  });

  it('é criada pela direção, com senha que não precisa ser trocada na TV', () => {
    entrar('direcao');
    const dados = { nome: 'TV do corredor', usuario: 'PainelCorredor', senha: 'demo-cca-2027' };
    const { usuario, senha } = chamar<ComSenha>('POST', 'usuarios/tv', dados);
    expect(usuario).toMatchObject({ cargo: 'PAINEL', tipo: null, provisoria: false });
    expect(falha(() => chamar('POST', 'usuarios/tv', dados))).toBe('usuario_em_uso');
    expect(usuario.usuario).toBe('painelcorredor');
    for (const ruim of ['abc', 'com espaço', 'painel@demo.example', 'coração'])
      expect(
        falha(() => chamar('POST', 'usuarios/tv', { ...dados, usuario: ruim })),
        ruim,
      ).toBe('dados_invalidos');
    // Não vira conta de pessoa, e pessoa não vira TV.
    const mudar = (id: number, email: string, cargo: string) =>
      falha(() => chamar('PUT', `usuarios/${id}`, { email, usuario: '', cargo }));
    expect(mudar(usuario.id, 'tv2@demo.example', 'DIRECAO')).toBe('dados_invalidos');
    expect(mudar(1, 'professor@demo.example', 'PAINEL')).toBe('dados_invalidos');
    b.configuracao.seguranca.senhaValidade = 1;
    b.usuarios.at(-1)!.senhaDesde = '2020-01-01T00:00:00.000Z';
    chamar('DELETE', 'sessao');
    chamar('POST', 'sessao', { email: dados.usuario, senha });
    expect(tela().hoje).toBe(HOJE);
  });

  it('continua ligada por dias, e cai na hora quando a direção desativa', () => {
    entrar('ccapainelrecep');
    const ontem = new Date(Date.now() - 20 * 3_600_000).toISOString();
    Object.assign(b.sessoes[0], { inicio: ontem, ultimo: ontem });
    conferirSessoes(b, true);
    expect(tela().hoje).toBe(HOJE);
    b.usuarios.find((u) => u.cargo === 'PAINEL')!.ativo = false;
    expect(falha(tela)).toBe('sessao_expirada');
  });

  it('não recebe avisos nem entra na lista de quem lê comunicados', () => {
    entrar('direcao');
    expect(JSON.stringify(chamar('GET', 'comunicados/1'))).not.toContain('Painel da recepção');
    expect(b.notificacoes.some((n) => n.colaboradorId > 100_000)).toBe(false);
  });
});

describe('o que a tela mostra', () => {
  const nascer = (id: number, dia = HOJE.slice(5)) =>
    (b.alunos.find((a) => a.id === id)!.nascimento = `2012-${dia}`);

  it('aniversariantes do mês com dois nomes, a idade que completam, e o de hoje marcado', () => {
    nascer(1);
    entrar('ccapainelrecep');
    const p = tela().aniversariantes.find((x) => x.dono === 'alunos' && x.id === 1)!;
    expect(p).toMatchObject({
      hoje: true,
      dia: Number(HOJE.slice(8)),
      idade: Number(HOJE.slice(0, 4)) - 2012,
    });
    expect(p.nome).toBe(doisNomes(b.alunos.find((a) => a.id === 1)!.nome));
    expect(JSON.stringify(tela().aniversariantes)).not.toMatch(/2012|nascimento|cpf|telefone/);
  });

  it('a idade some para todos quando a escola desmarca', () => {
    nascer(1);
    entrar('secretaria');
    expect(tela().ajustes.idade).toBe(true);
    chamar('PUT', 'tv/ajustes', { ...b.tv, idade: false } satisfies AjustesTv);
    expect(tela().aniversariantes.length).toBeGreaterThan(0);
    expect(tela().aniversariantes.every((p) => p.idade === null)).toBe(true);
    const { idade: _, ...semIdade } = b.tv;
    expect(falha(() => chamar('PUT', 'tv/ajustes', semIdade))).toBe('dados_invalidos');
  });
  it.each([
    ['Lara Souza Lima', 'Lara Souza'],
    ['Ana de Souza Reis', 'Ana de Souza'],
    ['Bia', 'Bia'],
  ])('%s aparece como %s', (nome, curto) => expect(doisNomes(nome)).toBe(curto));

  it('foto de aluno só com autorização valendo, e só de quem está na tela', () => {
    nascer(1);
    const outro = HOJE.slice(5, 7) === '01' ? '02-10' : '01-10';
    nascer(2, outro);
    for (const id of [1, 2]) b.fotos.push({ dono: 'alunos', id, versao: 9, conteudo: 'foto' });
    entrar('ccapainelrecep');
    const foto = (id: number) => falha(() => chamar('GET', `tv/fotos/alunos/${id}`));
    const versao = () =>
      tela().aniversariantes.find((x) => x.dono === 'alunos' && x.id === 1)!.foto;
    expect([versao(), foto(1)]).toEqual([0, 'nao_encontrado']);
    for (const alunoId of [1, 2])
      b.consentimentos.push({
        id: alunoId,
        alunoId,
        responsavelId: 1,
        data: HOJE,
        registradoPor: '',
        revogadaEm: null,
      });
    expect([versao(), foto(1), foto(2)]).toEqual([9, 'passou', 'nao_encontrado']);
    b.consentimentos[0].revogadaEm = HOJE;
    expect([versao(), foto(1)]).toEqual([0, 'nao_encontrado']);
  });

  it('eventos da escola toda, sem os internos nem os de uma turma só', () => {
    const evento = (
      tipo: 'OUTRO' | 'PRAZO' | 'REUNIAO_PEDAGOGICA',
      titulo: string,
      turmaIds = [] as number[],
    ) =>
      b.eventos.push({
        ...b.eventos[0],
        id: b.eventos.length + 900,
        tipo,
        titulo,
        inicio: HOJE,
        fim: HOJE,
        turmaIds,
      });
    evento('OUTRO', 'Feira');
    evento('PRAZO', 'Fechar notas');
    evento('REUNIAO_PEDAGOGICA', 'Reunião interna');
    evento('OUTRO', 'Só da Colômbia', [1]);
    entrar('ccapainelrecep');
    const titulos = tela().eventos.map((e) => e.titulo);
    expect(titulos).toContain('Feira');
    for (const t of ['Fechar notas', 'Reunião interna', 'Só da Colômbia'])
      expect(titulos).not.toContain(t);
  });

  it('avisos só no período deles, e a secretaria apaga e corrige', () => {
    entrar('secretaria');
    b.avisosTv = [];
    const gravar = (texto: string, inicio: string, fim = '') =>
      chamar<ControleTv>('POST', 'tv/avisos', { texto, inicio, fim });
    gravar('agora', HOJE);
    gravar('futuro', somarDias(HOJE, 1));
    gravar('passado', somarDias(HOJE, -3), somarDias(HOJE, -1));
    expect(tela().avisos.map((a) => a.texto)).toEqual(['agora']);
    expect(falha(() => gravar('x'.repeat(201), HOJE))).toBe('dados_invalidos');
    expect(falha(() => gravar('ordem', HOJE, somarDias(HOJE, -1)))).toBe('dados_invalidos');
    chamar('DELETE', 'tv/avisos/1');
    expect(tela().avisos).toEqual([]);
  });

  it('painel desligado ou vazio não passa; lista longa vira mais de uma tela', () => {
    entrar('direcao');
    const d = tela();
    const pessoa = { ...d.aniversariantes[0], dono: 'equipe' as const };
    const t: TelaTv = { ...d, avisos: [], aniversariantes: Array(13).fill(pessoa) };
    const ordem = (x: TelaTv) => [...new Set(quadrosDe(x).map((q) => q.painel))];
    expect(quadrosDe(t).filter((q) => q.painel === 'aniversariantes')).toHaveLength(2);
    expect(ordem(t).slice(0, 2)).toEqual(['aniversariantes', 'champions']);
    const nada = { aniversariantes: false, avisos: false, champions: false, eventos: false };
    expect(quadrosDe({ ...t, ajustes: { ...nada, idade: true, segundos: 20 } })).toEqual([]);
  });

  it('o tempo de cada tela tem limite', () => {
    entrar('direcao');
    const ajustar = (segundos: number) =>
      falha(() => chamar('PUT', 'tv/ajustes', { ...b.tv, segundos } satisfies AjustesTv));
    expect([9, 121, 20.5, 30].map(ajustar)).toEqual([
      ...Array(3).fill('dados_invalidos'),
      'passou',
    ]);
    expect(b.tv.segundos).toBe(30);
  });
});

describe('CCA Champions', () => {
  it('soma quantidade vezes o valor, e lançar de novo corrige em vez de somar', () => {
    entrar('direcao');
    lancar(1, [{ alunoIds: [1, 7] }, { criterioId: 2, quantidade: 3 }]);
    const pontos = () => tela().placares[trimestreDe(SEMANA)].turmas.find((t) => t.id === 1)!;
    const doAno = SEMANA.slice(0, 4) === HOJE.slice(0, 4);
    if (doAno) expect(pontos()).toMatchObject({ pontos: 35, semana: 35, posicao: 1 });
    lancar(1, [{ alunoIds: [1] }, { criterioId: 2, quantidade: 0 }]);
    const geral = tela().placares.geral;
    expect(geral.turmas[0]).toMatchObject({ id: 1, pontos: 10 });
    expect(geral.pessoas).toHaveLength(1);
    expect(geral.pessoas[0].pontos).toBe(10);
  });

  it('empate divide a posição, e trimestre e geral contam separados', () => {
    entrar('direcao');
    lancar(1, [{ quantidade: 2 }], '2026-02-04');
    lancar(2, [{ quantidade: 2 }], '2026-02-06');
    lancar(3, [{ quantidade: 1 }], '2026-05-06');
    const { geral } = tela().placares;
    expect(geral.turmas.slice(0, 3).map((t) => [t.pontos, t.posicao])).toEqual([
      [20, 1],
      [20, 1],
      [10, 3],
    ]);
    // Qualquer dia da semana cai na mesma segunda-feira.
    expect(new Set(b.championsPontos.map((p) => p.semana))).toEqual(
      new Set(['2026-02-02', '2026-05-04']),
    );
    expect(geral.ate).toBe('2026-05-04');
  });

  it('mudar ou remover uma forma de pontuar não mexe no que já foi lançado', () => {
    entrar('secretaria');
    lancar(1, [{ quantidade: 1 }]);
    chamar('PUT', 'champions/criterios/1', { nome: 'Presença', pontos: 50 });
    lancar(1, [{ quantidade: 2 }]);
    expect(tela().placares.geral.turmas[0].pontos).toBe(20);
    for (const id of [1, 2, 3]) chamar('DELETE', `champions/criterios/${id}`);
    expect(tela().placares.geral.turmas[0].pontos).toBe(20);
    const [novo] = chamar<{ id: number }[]>('POST', 'champions/criterios', {
      nome: 'N',
      pontos: 1,
    });
    expect(novo.id).not.toBe(1);
  });

  it('o professor lança só nas turmas dele, e ninguém lança na semana que vem', () => {
    entrar('professor');
    expect(lancar(1, [{ alunoIds: [1] }]).turmas.map((t) => t.id)).not.toContain(4);
    expect(falha(() => lancar(4, [{ quantidade: 1 }]))).toBe('nao_encontrado');
    expect(falha(() => lancar(1, [{ alunoIds: [5] }]))).toBe('dados_invalidos');
    expect(falha(() => lancar(1, [{ quantidade: -1 }]))).toBe('dados_invalidos');
    expect(falha(() => lancar(1, [{ quantidade: 1 }], somarDias(HOJE, 7)))).toBe('dados_invalidos');
  });

  it('quem foi anonimizado some da lista, mas os pontos da turma ficam', () => {
    entrar('direcao');
    lancar(1, [{ alunoIds: [1] }]);
    b.alunos.find((a) => a.id === 1)!.anonimizado = true;
    const { geral } = tela().placares;
    expect(geral.pessoas).toEqual([]);
    expect(geral.turmas[0].pontos).toBe(10);
  });
});
