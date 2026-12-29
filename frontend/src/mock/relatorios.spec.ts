import pt from '../../public/i18n/pt-BR.json';
import { PainelFrequencia } from '../app/features/frequencia/modelos';
import { AlunoEmRisco } from '../app/features/painel/modelos';
import { Relatorio, RELATORIOS } from '../app/features/relatorios/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const gerar = (id: string, filtros: Record<string, string | number> = {}) =>
  chamar<Relatorio>('POST', `relatorios/${id}`, filtros);
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const texto = (chave: string) => {
  const [grupo, nome] = chave.split('.');
  return (pt as Record<string, Record<string, string>>)[grupo]?.[nome];
};
const resumo = (r: Relatorio, id: string) => r.resumo.find((x) => x.id === id)!.valor;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('relatórios', () => {
  it('não aceita filtro no endereço, que pode ter nome de aluno', () =>
    expect(falha(() => chamar('GET', 'relatorios/alunos?aluno=Bruno'))).not.toBe('aceitou'));

  it.each(RELATORIOS.map((r) => [r.id, r] as const))(
    '%s: colunas, textos e valores combinam',
    (id, d) => {
      const r = gerar(id);
      expect(texto(`relatorios.${id}`)).toBeTruthy();
      expect(texto(`relatorios.${id}_ajuda`)).toBeTruthy();
      for (const s of d.situacoes ?? []) expect(texto(s), s).toBeTruthy();
      for (const c of [...r.colunas, ...r.resumo])
        expect(texto(`relatorios.c_${c.id}`), c.id).toBeTruthy();
      const ids = r.colunas.map((c) => c.id).sort();
      for (const l of r.linhas) {
        expect(Object.keys(l).sort()).toEqual(ids);
        for (const c of r.colunas) {
          const v = l[c.id];
          if (v === null) continue;
          if (c.tipo === 'numero' || c.tipo === 'percentual')
            expect(v, c.id).toEqual(expect.any(Number));
          if (c.tipo === 'data') expect(v, c.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          if (c.tipo === 'chaves')
            for (const k of String(v).split('|')) expect(texto(k), k).toBeTruthy();
        }
      }
    },
  );

  it('a frequência é a mesma da tela de Frequência', () => {
    const tela = chamar<PainelFrequencia>('GET', 'frequencia');
    const r = gerar('frequencia_alunos');
    for (const a of tela.alunos) {
      const l = r.linhas.find((x) => x['codigo'] === a.codigo && x['idioma'] === a.idioma)!;
      expect(l, a.nome).toMatchObject({
        presencas: a.presencas,
        faltas: a.faltas,
        frequencia: a.percentual,
      });
      expect(!!l['alerta']).toBe(a.alerta);
    }
    const alerta = gerar('frequencia_alunos', { situacao: 'frequencia.baixa' });
    expect(alerta.linhas.length).toBe(resumo(r, 'em_alerta'));
  });
  it('alunos em risco e médias são os das outras telas', () => {
    const tela = chamar<AlunoEmRisco[]>('GET', 'riscos');
    const r = gerar('riscos');
    expect(r.linhas.map((l) => [l['codigo'], l['media']])).toEqual(
      tela.map((a) => [a.codigo, a.media]),
    );
    for (const l of gerar('medias_alunos').linhas) {
      const igual = r.linhas.find((x) => x['codigo'] === l['codigo'] && x['turma'] === l['turma']);
      if (
        igual &&
        l['livro'] ===
          b.livros.find((x) => x.id === b.turmas.find((t) => t.nome === l['turma'])!.livroId)!.nome
      )
        expect(l['media']).toBe(igual['media']);
    }
  });

  it('todo aluno do cadastro aparece, e a situação separa sem sobra', () => {
    const codigos = (f = {}) => new Set(gerar('alunos', f).linhas.map((l) => l['codigo']));
    expect(codigos().size).toBe(b.alunos.length);
    const partes = ['ATIVO', 'INATIVO', 'DESISTENTE'].map(
      (s) => codigos({ situacao: `alunos.${s}` }).size,
    );
    expect(partes.reduce((s, n) => s + n, 0)).toBe(b.alunos.length);
  });
  it('filtra por turma, professor, material e nome sem acento', () => {
    const t = b.turmas.find((x) => x.situacao === 'ATIVA' && x.vinculos.some((v) => !v.fim))!;
    const linhas = gerar('alunos', { turma: t.id }).linhas;
    expect(linhas).toHaveLength(t.vinculos.filter((v) => !v.fim).length);
    expect(new Set(linhas.map((l) => l['turma']))).toEqual(new Set([t.nome]));
    const professor = b.equipe.find((c) => c.id === t.professorId)!.nome;
    for (const l of gerar('medias_alunos', { professor: t.professorId, livro: t.livroId }).linhas)
      expect(l).toMatchObject({ professor });
    const nome = String(linhas[0]['aluno']);
    const busca = nome
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toUpperCase();
    expect(gerar('alunos', { aluno: busca }).linhas[0]['aluno']).toBe(nome);
  });
  it('faixa de notas deixa de fora quem não tem nota', () => {
    const todas = gerar('medias_alunos').linhas;
    const alta = gerar('medias_alunos', { min: 60 }).linhas;
    const baixa = gerar('medias_alunos', { max: 59.99 }).linhas;
    expect(alta.every((l) => Number(l['media']) >= 60 && l['media'] !== null)).toBe(true);
    expect(alta.length + baixa.length).toBe(todas.filter((l) => l['media'] !== null).length);
  });

  it('período: ano atual por padrão, datas valem mais e invertido é recusado', () => {
    expect(gerar('faltas')).toMatchObject({ de: '2027-01-01', ate: '2027-12-31' });
    expect(gerar('faltas', { ano: 2026 })).toMatchObject({ de: '2026-01-01', ate: '2026-12-31' });
    const r = gerar('faltas', { de: '2027-03-01', ate: '2027-03-05' });
    expect(r.linhas.every((l) => l['data']! >= '2027-03-01' && l['data']! <= '2027-03-05')).toBe(
      true,
    );
    expect(falha(() => gerar('faltas', { de: '2027-03-05', ate: '2027-03-01' }))).toBe(
      'dados_invalidos',
    );
    expect(gerar('turmas').de).toBeNull();
  });
  it('livros feitos antes de a turma existir no sistema também contam', () => {
    const r = b.resultados.find((x) => x.turmaId === 0)!;
    const { codigo } = b.alunos.find((a) => a.id === r.alunoId)!;
    expect(b.turmas.some((t) => t.id === r.turmaId)).toBe(false);
    expect(gerar('aprovacao').linhas).toHaveLength(b.resultados.length);
    expect(gerar('aprovacao', { ano: r.ano + 1 }).linhas).toHaveLength(0);
    expect(gerar('aprovacao', { aluno: codigo, idioma: r.idioma }).linhas[0]).toMatchObject({
      livro: r.livro,
      media: r.media,
      turma: null,
    });
    expect(gerar('aprovacao', { turma: 1 }).linhas).toHaveLength(0);
    expect(gerar('historico', { aluno: codigo }).linhas[0]).toMatchObject({ livro: r.livro });
    const doProfessor = gerar('desempenho').linhas.find((l) => l['professor'] === r.professor)!;
    expect(doProfessor['aprovados']).toBe(
      b.resultados.filter((x) => x.professor === r.professor && x.resultado === 'APROVADO').length,
    );
  });
  it('faltas batem com a frequência por turma', () => {
    const f = gerar('faltas');
    const t = gerar('frequencia_turmas');
    expect(resumo(f, 'faltas')).toBe(resumo(t, 'faltas'));
    expect(resumo(f, 'justificadas')).toBe(resumo(t, 'justificadas'));
  });

  it('aula de substituto conta para quem deu a aula', () => {
    const aula = b.aulas.filter((a) => a.data >= '2027').at(-1)!;
    const t = b.turmas.find((x) => x.id === aula.turmaId)!;
    const outro = b.equipe.find((c) => c.tipo === 'professores' && c.id !== t.professorId)!;
    const registradas = (codigo: string) =>
      Number(gerar('professores').linhas.find((l) => l['codigo'] === codigo)!['registradas']);
    t.substituicoes = [];
    const antes = registradas(outro.codigo);
    t.substituicoes = [
      {
        id: 99,
        substitutoId: outro.id,
        titularId: t.professorId,
        inicio: aula.data,
        fim: aula.data,
        motivo: '',
        por: 'x',
      },
    ];
    expect(registradas(outro.codigo)).toBe(antes + 1);
    expect(gerar('substituicoes', { professor: outro.id }).linhas).toHaveLength(1);
  });
  it('aula passada sem chamada aparece até alguém registrar', () => {
    const antes = Number(resumo(gerar('professores'), 'sem_chamada'));
    const passada = b.aulas.find(
      (a) =>
        a.data < '2027-03-10' && b.turmas.some((t) => t.id === a.turmaId && t.situacao === 'ATIVA'),
    )!;
    b.aulas = b.aulas.filter((a) => a !== passada);
    expect(resumo(gerar('professores'), 'sem_chamada')).toBe(antes + 1);
  });

  it('só quem pode ver relatórios e o módulo de origem', () => {
    entrar('professor');
    expect(falha(() => gerar('turmas'))).toBe('sem_permissao');
    entrar('secretaria');
    expect(gerar('professores').colunas.map((c) => c.id)).not.toContain('sem_plano');
    b.cargos.SECRETARIA.permissoes = b.cargos.SECRETARIA.permissoes.filter(
      (p) => p !== 'professores:ver' && p !== 'professores:editar' && p !== 'ausencias:registrar',
    );
    expect(falha(() => gerar('ausencias'))).toBe('sem_permissao');
    expect(falha(() => gerar('turmas'))).toBe('aceitou');
    entrar('direcao');
    expect(falha(() => gerar('nada'))).toBe('nao_encontrado');
  });
});
