import { emojiValido } from '../app/features/turmas/emoji';
import { Aluno } from '../app/features/alunos/modelos';
import { Conflito, DadosTurma, Turma, TurmaResumo } from '../app/features/turmas/modelos';
import { hojeIso } from '../app/shared/formatos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar } from './dados';

let b: Banco;
const chamar = <T = Turma>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
/** Código do erro; em conflito, os tipos encontrados. */
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    const { codigo, dados } = e as { codigo?: string; dados?: { conflitos?: Conflito[] } };
    return dados?.conflitos ? dados.conflitos.map((c) => c.tipo).join(',') : (codigo ?? String(e));
  }
  return 'aceitou';
};
const ano = new Date().getFullYear();
const h = (dia: number, inicio: string, fim: string) => ({ dia, inicio, fim });
const turma = (t: Partial<DadosTurma> = {}): DadosTurma => ({
  nome: 'Nova',
  emoji: '',
  idioma: 'Inglês',
  livroId: 4,
  professorId: 1,
  ano,
  capacidade: 10,
  horarios: [h(5, '14:00', '15:00')],
  ...t,
});
const dia = (somar: number) => {
  const d = new Date();
  d.setDate(d.getDate() + somar);
  return hojeIso(d);
};

describe('turmas na API simulada', () => {
  beforeEach(() => {
    b = bancoDeExemplos();
    entrar('secretaria');
  });

  it('dados iniciais respeitam as próprias regras', () => {
    for (const t of b.turmas.filter((x) => x.situacao === 'ATIVA'))
      for (const v of t.vinculos) {
        const a = b.alunos.find((x) => x.id === v.alunoId)!;
        expect(a.situacao).toBe('ATIVO');
        expect(a.percursos.some((p) => p.livroId === t.livroId)).toBe(true);
      }
    expect(chamar<TurmaResumo[]>('GET', 'turmas').map((t) => t.lotacao)).toEqual([
      'QUASE',
      'LOTADA',
      'LIVRE',
      'LIVRE',
      'LIVRE',
      'LIVRE',
      'LIVRE',
    ]);
  });

  it('cria com código próprio e a avaliação do livro congelada', () => {
    const t = chamar('POST', 'turmas', turma());
    expect(t).toMatchObject({
      codigo: 'T008',
      professor: 'Daniel Nunes',
      nivel: 'B1',
      vagas: 10,
      semAvaliacao: false,
    });
    b.livros.find((l) => l.id === 4)!.ativo!.mediaMinima = 99;
    expect(b.turmas[7].avaliacao!.mediaMinima).toBe(60);
  });

  it('turma sem avaliação recebe a primeira que for ativada no livro', () => {
    b.livros.find((l) => l.id === 9)!.ativo = null;
    b.turmas.find((t) => t.id === 5)!.avaliacao = null;
    expect(chamar('GET', 'turmas/5').semAvaliacao).toBe(true);
    const livro = b.livros.find((l) => l.id === 9)!;
    const avaliacao = structuredClone(b.livros[0].ativo!);
    chamar('PUT', 'livros/9', { ...livro, avaliacao, ativar: true });
    expect(chamar('GET', 'turmas/5').semAvaliacao).toBe(false);
  });

  it('recusa dados sem sentido', () => {
    for (const x of [
      { nome: ' ' },
      { capacidade: 0 },
      { horarios: [] },
      { livroId: 9 },
      { professorId: 4 },
      { ano: ano - 1 },
      { horarios: [h(1, '10:00', '10:00')] },
    ])
      expect(falha(() => chamar('POST', 'turmas', turma(x)))).toBe('dados_invalidos');
    expect(falha(() => chamar('POST', 'turmas', turma({ professorId: 2 })))).toBe(
      'professor_idioma',
    );
    expect(
      falha(() =>
        chamar(
          'POST',
          'turmas',
          turma({ horarios: [h(5, '14:00', '15:00'), h(5, '14:30', '16:00')] }),
        ),
      ),
    ).toBe('horarios_sobrepostos');
  });

  it('impede conflitos do professor; aulas encostadas não conflitam', () => {
    const tentar = (horarios: DadosTurma['horarios'], x = {}) =>
      falha(() => chamar('POST', 'turmas', turma({ horarios, ...x })));
    expect(tentar([h(1, '15:00', '16:00')])).toBe('PROFESSOR_OCUPADO');
    expect(tentar([h(5, '20:30', '21:30')])).toBe('PROFESSOR_INDISPONIVEL');
    expect(tentar([h(6, '14:00', '15:00')])).toBe('PROFESSOR_INDISPONIVEL');
    expect(tentar([h(1, '15:30', '16:00')])).toBe('aceitou');
    // Em outro ano letivo, o mesmo horário está livre.
    expect(tentar([h(1, '14:00', '15:00')], { ano: ano + 1, nome: 'Outro ano' })).not.toBe(
      'aceitou',
    );
  });

  it('férias que ainda vão ocorrer impedem; as passadas, não', () => {
    const p = b.equipe[0];
    const ferias = (inicio: string, fim: string) =>
      (p.ausencias = [
        { id: 1, tipo: 'FERIAS', inicio, fim, minutos: null, motivo: '', justificada: true },
      ]);
    ferias(dia(-20), dia(-10));
    expect(falha(() => chamar('POST', 'turmas', turma()))).toBe('aceitou');
    ferias(dia(0), dia(5));
    expect(
      falha(() =>
        chamar('POST', 'turmas', turma({ nome: 'B', horarios: [h(5, '16:00', '17:00')] })),
      ),
    ).toBe('PROFESSOR_AUSENTE');
  });

  it('só a direção autoriza exceção, que fica no histórico', () => {
    const dados = { ...turma({ horarios: [h(1, '15:00', '16:00')] }), autorizar: true };
    expect(falha(() => chamar('POST', 'turmas', dados))).toBe('sem_permissao');
    expect(b.turmas).toHaveLength(7);
    entrar('direcao');
    const t = chamar('POST', 'turmas', dados);
    expect(t.movimentos.map((m) => [m.tipo, m.dados['conflito']])).toEqual([
      ['CADASTRO', undefined],
      ['EXCECAO', 'PROFESSOR_OCUPADO'],
    ]);
    // Editar outra coisa não pede a mesma autorização de novo.
    entrar('secretaria');
    expect(
      falha(() =>
        chamar('PUT', `turmas/${t.id}`, { ...dados, autorizar: false, nome: 'Renomeada' }),
      ),
    ).toBe('aceitou');
  });

  it('inclui aluno só se livro, situação, vaga e horário permitirem', () => {
    const incluir = (t: number, alunoId: number, autorizar = false) =>
      falha(() => chamar('POST', `turmas/${t}/alunos`, { alunoId, autorizar }));
    expect(chamar<Aluno[]>('GET', 'turmas/6/candidatos').map((a) => a.id)).toEqual([21]);
    expect(incluir(6, 4)).toBe('aluno_incompativel');
    expect(incluir(6, 3)).toBe('aluno_incompativel');
    expect(incluir(6, 21)).toBe('aceitou');
    expect(incluir(6, 21)).toBe('aluno_incompativel');
    // Lotada: só com exceção da direção.
    b.alunos.find((a) => a.id === 21)!.percursos[0].livroId = 2;
    b.turmas[5].vinculos = [];
    expect(incluir(2, 21)).toBe('TURMA_LOTADA');
    entrar('direcao');
    expect(incluir(2, 21, true)).toBe('aceitou');
    expect(chamar('GET', 'turmas/2')).toMatchObject({ vagas: 0, lotacao: 'LOTADA' });
  });

  it('aluno de dois idiomas não pode ter aulas ao mesmo tempo', () => {
    b.turmas[4].horarios = [h(1, '15:00', '16:00')];
    b.turmas[4].vinculos = [];
    expect(falha(() => chamar('POST', 'turmas/5/alunos', { alunoId: 1 }))).toBe('ALUNO_OCUPADO');
    b.turmas[4].horarios = [h(1, '10:00', '11:00')];
    chamar('POST', 'turmas/5/alunos', { alunoId: 1 });
    // Mudar o horário da turma também confere os alunos dela.
    const { nome, idioma, livroId, capacidade } = b.turmas[4];
    expect(
      falha(() =>
        chamar('PUT', 'turmas/5', {
          nome,
          emoji: '',
          idioma,
          livroId,
          professorId: 2,
          ano,
          capacidade,
          horarios: [h(1, '15:00', '16:00')],
        }),
      ),
    ).toBe('ALUNO_OCUPADO');
  });

  it('transferência valida o livro e preserva a passagem anterior', () => {
    expect(
      falha(() => chamar('POST', 'turmas/3/transferencias', { alunoId: 3, destinoId: 4 })),
    ).toBe('aluno_incompativel');
    chamar('POST', 'turmas/3/transferencias', { alunoId: 3, destinoId: 6 });
    const a = chamar<Aluno>('GET', 'alunos/3');
    expect(a.turmas.map((t) => [t.id, t.fim, t.saida])).toEqual([
      [6, null, null],
      [3, hojeIso(), 'TRANSFERENCIA'],
    ]);
    expect(a.movimentos.at(-1)).toMatchObject({
      tipo: 'TRANSFERENCIA',
      dados: { de: 'Argentina', para: 'Egito' },
    });
  });

  it('interromper um idioma tira só da turma dele; trocar de livro exige sair antes', () => {
    chamar('POST', 'alunos/1/idiomas/interromper', { idioma: 'Espanhol' });
    expect(b.turmas[4].vinculos.find((v) => v.alunoId === 1)!.saida).toBe('INTERRUPCAO');
    expect(b.turmas[0].vinculos.find((v) => v.alunoId === 1)!.fim).toBeNull();
    const teste = {
      data: hojeIso(),
      nivel: 'A2',
      resultado: 'x',
      aplicadoPor: 'y',
      observacao: '',
    };
    expect(
      falha(() => chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 2, teste })),
    ).toBe('aluno_em_turma');
  });

  it('turma com alunos não muda de livro nem encerra; vazia, encerra e trava', () => {
    expect(falha(() => chamar('PUT', 'turmas/1', { ...turma(), nome: 'Colômbia' }))).toBe(
      'turma_com_alunos',
    );
    expect(falha(() => chamar('POST', 'turmas/1/encerrar'))).toBe('turma_tem_alunos');
    for (const { alunoId } of b.turmas[0].vinculos.filter((v) => !v.fim))
      chamar('DELETE', `turmas/1/alunos/${alunoId}`);
    expect(chamar('POST', 'turmas/1/encerrar').situacao).toBe('ENCERRADA');
    expect(falha(() => chamar('POST', 'turmas/1/alunos', { alunoId: 1 }))).toBe('turma_encerrada');
    expect(falha(() => chamar('PUT', 'turmas/1', turma({ livroId: 1 })))).toBe('turma_encerrada');
  });

  it('substituto precisa estar livre no período e só então vê a turma', () => {
    const s = (x = {}) => ({
      substitutoId: 1,
      inicio: dia(0),
      fim: dia(6),
      motivo: 'Consulta',
      ...x,
    });
    // Daniel já dá aula na terça e quinta, 19h, mesma hora da turma 4.
    expect(falha(() => chamar('POST', 'turmas/4/substituicoes', s()))).toBe('PROFESSOR_OCUPADO');
    expect(falha(() => chamar('POST', 'turmas/6/substituicoes', s({ substitutoId: 2 })))).toBe(
      'professor_idioma',
    );
    expect(falha(() => chamar('POST', 'turmas/6/substituicoes', s({ substitutoId: 3 })))).toBe(
      'dados_invalidos',
    );
    b.turmas[5].horarios = [1, 2, 3, 4, 5, 6].map((d) => h(d, '12:00', '13:00'));
    b.equipe[0].disponibilidade = [];
    expect(falha(() => chamar('POST', 'turmas/6/substituicoes', s()))).toBe('aceitou');
    expect(falha(() => chamar('POST', 'turmas/6/substituicoes', s()))).toBe(
      'substituicao_repetida',
    );
    expect(chamar('GET', 'turmas/6').substituto).toEqual({ nome: 'Daniel Nunes', ate: dia(6) });
    entrar('professor');
    expect(chamar<TurmaResumo[]>('GET', 'turmas').map((t) => t.id)).toEqual([1, 2, 3, 6]);
    Object.assign(b.turmas[5].substituicoes[0], { inicio: dia(-9), fim: dia(-1) });
    expect(chamar<TurmaResumo[]>('GET', 'turmas').map((t) => t.id)).toEqual([1, 2, 3]);
    expect(falha(() => chamar('GET', 'turmas/6'))).toBe('nao_encontrado');
  });

  it('período sem nenhuma aula da turma não aceita substituição', () => {
    const domingo = new Date();
    domingo.setDate(domingo.getDate() + (7 - domingo.getDay()));
    const d = hojeIso(domingo);
    expect(
      falha(() =>
        chamar('POST', 'turmas/6/substituicoes', {
          substitutoId: 1,
          inicio: d,
          fim: d,
          motivo: 'x',
        }),
      ),
    ).toBe('sem_aula_no_periodo');
  });

  it('professor com turma ativa não pode ser desativado', () => {
    expect(falha(() => chamar('PUT', 'professores/1', { ...b.equipe[0], ativo: false }))).toBe(
      'professor_com_turmas',
    );
    expect(
      falha(() => chamar('PUT', 'professores/1', { ...b.equipe[0], idiomas: ['Espanhol'] })),
    ).toBe('professor_com_turmas');
  });

  it('professor com substituição marcada não pode ser desativado; passada, pode', () => {
    b.turmas.forEach((t) => (t.professorId = 1));
    const s = { titularId: 1, substitutoId: 2, motivo: 'x', por: 'y', id: 1 };
    b.turmas[5].substituicoes = [{ ...s, inicio: dia(1), fim: dia(3) }];
    const professor = () => b.equipe.find((c) => c.id === 2)!;
    const salvar = (ativo: boolean) =>
      falha(() => chamar('PUT', 'professores/2', { ...professor(), ativo }));
    expect(salvar(true)).toBe('aceitou');
    expect(salvar(false)).toBe('professor_com_substituicoes');
    Object.assign(b.turmas[5].substituicoes[0], { inicio: dia(-3), fim: dia(-1) });
    expect(salvar(false)).toBe('aceitou');
  });

  it('coordenação e professor consultam sem alterar', () => {
    for (const conta of ['coordenacao', 'professor']) {
      entrar(conta);
      expect(chamar('GET', 'turmas/1').alunos).toHaveLength(4);
      expect(falha(() => chamar('POST', 'turmas', turma()))).toBe('sem_permissao');
      expect(falha(() => chamar('POST', 'turmas/1/encerrar'))).toBe('sem_permissao');
    }
  });
});

describe('nome e emoji da turma', () => {
  it('aceita um emoji só, inclusive composto, ou nenhum', () => {
    const bons = ['', '🦅', '🇧🇷', '👨‍👩‍👧', '⭐', '❤️', '1️⃣'];
    expect(bons.filter((e) => !emojiValido(e))).toEqual([]);
    expect(['A', '7', '🦅🦅', '🦅a', '<b>'].filter(emojiValido)).toEqual([]);
  });

  it('muda o nome e o emoji com alunos na turma; o nome não repete entre as ativas', () => {
    b = bancoDeExemplos();
    entrar('secretaria');
    const dados = { ...turma(), ...b.turmas[0] };
    const t = chamar('PUT', 'turmas/1', { ...dados, nome: ' Águias  da CCA ', emoji: '🦅' });
    expect(t).toMatchObject({ nome: 'Águias da CCA', emoji: '🦅' });
    expect(falha(() => chamar('PUT', 'turmas/2', { ...b.turmas[1], nome: 'águias da cca' }))).toBe(
      'turma_repetida',
    );
    expect(falha(() => chamar('PUT', 'turmas/1', { ...dados, emoji: 'oi' }))).toBe(
      'dados_invalidos',
    );
  });

  it('o emoji não repete entre as turmas ativas; sem emoji pode, e a encerrada libera o dela', () => {
    b = bancoDeExemplos();
    entrar('secretaria');
    const nova = { ...b.turmas[0], horarios: [{ dia: 6, inicio: '06:00', fim: '06:30' }] };
    const criar = (nome: string, emoji: string) =>
      chamar('POST', 'turmas', { ...nova, nome, emoji, autorizar: false });
    expect(falha(() => criar('Nova', b.turmas[1].emoji))).toBe('emoji_repetido');
    b.turmas[1].emoji = '❤️';
    expect(falha(() => chamar('PUT', 'turmas/1', { ...b.turmas[0], emoji: '❤' }))).toBe(
      'emoji_repetido',
    );
    b.turmas[1].situacao = 'ENCERRADA';
    expect(chamar('PUT', 'turmas/1', { ...b.turmas[0], emoji: '❤' })).toMatchObject({ emoji: '❤' });
    b.turmas[2].emoji = b.turmas[3].emoji = '';
    chamar('PUT', 'turmas/3', { ...b.turmas[2], nome: 'Sem emoji' });
    // Quem já repetia antes da regra ainda edita o resto.
    b.turmas[4].emoji = b.turmas[5].emoji;
    chamar('PUT', 'turmas/5', { ...b.turmas[4], nome: 'Outro nome' });
  });

  it('turmas fictícias têm nome de país; na demonstração antiga, só muda a que não foi renomeada', () => {
    b = bancoDeExemplos();
    expect(b.turmas.map((t) => `${t.emoji} ${t.nome}`)).toEqual([
      '🇨🇴 Colômbia',
      '🇯🇴 Jordânia',
      '🇦🇷 Argentina',
      '🇮🇹 Itália',
      '🇵🇪 Peru',
      '🇪🇬 Egito',
      '🇮🇸 Islândia',
    ]);
    expect(b.turmas.every((t) => emojiValido(t.emoji))).toBe(true);
    b.versao = 23;
    Object.assign(b.turmas[0], { emoji: '🦅', nome: 'Intro Tarde' });
    Object.assign(b.turmas[1], { emoji: '🦁', nome: 'Leões' });
    Object.assign(b.turmas[2], { emoji: '⭐', nome: 'Interchange 2 Tarde' });
    const { turmas } = migrar(b)!;
    expect(turmas.slice(0, 3).map((t) => `${t.emoji} ${t.nome}`)).toEqual([
      '🇨🇴 Colômbia',
      '🦁 Leões',
      '⭐ Interchange 2 Tarde',
    ]);
  });
});
