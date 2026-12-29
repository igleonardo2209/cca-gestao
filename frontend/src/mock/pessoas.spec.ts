import {
  Aluno,
  DadosAluno,
  LinhaImportacao,
  ResultadoImportacao,
  VinculoResponsavel,
} from '../app/features/alunos/modelos';
import { Colaborador, DadosColaborador } from '../app/features/equipe/modelos';
import { cpfValido, dataValida, hojeIso, idade, mascarar } from '../app/shared/formatos';
import { ENDERECO_VAZIO } from '../app/shared/modelos-pessoa';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';
import { COLUNAS, interpretar } from './planilha';

const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const menor = `${new Date().getFullYear() - 10}-01-01`;
const responsavel = (r: Partial<VinculoResponsavel> = {}): VinculoResponsavel => ({
  responsavelId: null,
  nome: 'Resp Novo',
  telefone: '(11) 90000-9999',
  email: '',
  parentesco: 'MAE',
  principal: true,
  recebeComunicados: true,
  ...r,
});
const aluno = (a: Partial<DadosAluno> = {}): DadosAluno => ({
  nome: 'Aluno Novo',
  nascimento: '1990-05-10',
  cpf: '',
  genero: '',
  telefone: '',
  email: '',
  endereco: ENDERECO_VAZIO,
  entrada: hojeIso(),
  observacao: '',
  responsaveis: [],
  ...a,
});
const teste = {
  data: hojeIso(),
  nivel: 'A2',
  resultado: '70%',
  aplicadoPor: 'Marcos Teles',
  observacao: '',
};

describe('formatos', () => {
  it('CPF, máscaras, datas e idade', () => {
    expect(cpfValido('52998224725')).toBe(true);
    expect(['52998224724', '11111111111', '123'].some(cpfValido)).toBe(false);
    expect([
      mascarar('cpf', '52998224725'),
      mascarar('cpf', '5299'),
      mascarar('telefone', '11900001234'),
      mascarar('telefone', '1130001234'),
      mascarar('cep', '01000000'),
    ]).toEqual(['529.982.247-25', '529.9', '(11) 90000-1234', '(11) 3000-1234', '01000-000']);
    expect([dataValida('2024-02-29'), dataValida('2023-02-29')]).toEqual([true, false]);
    expect([idade('2010-06-15', '2028-06-14'), idade('2010-06-15', '2028-06-15')]).toEqual([
      17, 18,
    ]);
  });
});

describe('pessoas na API simulada', () => {
  let b: Banco;
  const chamar = <T = Aluno>(metodo: string, url: string, corpo: unknown = null) =>
    responder(b, metodo, `/api/${url}`, corpo) as T;
  const entrar = (conta: string) =>
    chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
  beforeEach(() => {
    b = bancoDeExemplos();
    entrar('secretaria');
  });

  it('gera código em sequência e nunca reutiliza', () => {
    expect(chamar('POST', 'alunos', aluno()).codigo).toBe('CCA0025');
    b.alunos.pop();
    expect(chamar('POST', 'alunos', aluno()).codigo).toBe('CCA0026');
    b.proximoAluno = 10000;
    expect(chamar('POST', 'alunos', aluno({ nome: 'Outro' })).codigo).toBe('CCA10000');
  });

  it('menor exige responsável principal com telefone', () => {
    expect(falha(() => chamar('POST', 'alunos', aluno({ nascimento: menor })))).toBe(
      'responsavel_obrigatorio',
    );
    expect(
      falha(() =>
        chamar(
          'POST',
          'alunos',
          aluno({ nascimento: menor, responsaveis: [responsavel({ telefone: '' })] }),
        ),
      ),
    ).toBe('responsavel_obrigatorio');
    expect(
      chamar('POST', 'alunos', aluno({ nascimento: menor, responsaveis: [responsavel()] }))
        .responsaveis[0].telefone,
    ).toBe('11900009999');
  });

  it('recusa CPF inválido, aluno repetido e dois principais', () => {
    expect(falha(() => chamar('POST', 'alunos', aluno({ cpf: '123.456.789-00' })))).toBe(
      'dados_invalidos',
    );
    chamar('POST', 'alunos', aluno({ cpf: '529.982.247-25' }));
    expect(falha(() => chamar('POST', 'alunos', aluno({ nome: 'Xis', cpf: '52998224725' })))).toBe(
      'aluno_repetido',
    );
    expect(falha(() => chamar('POST', 'alunos', aluno({ nome: 'aluno  nôvo' })))).toBe(
      'aluno_repetido',
    );
    expect(
      falha(() =>
        chamar(
          'POST',
          'alunos',
          aluno({ nome: 'Zé', responsaveis: [responsavel(), responsavel()] }),
        ),
      ),
    ).toBe('dados_invalidos');
  });

  it('irmãos usam o mesmo responsável e a correção vale para os dois', () => {
    const total = b.responsaveis.length;
    const a = chamar('POST', 'alunos', aluno({ nascimento: menor, responsaveis: [responsavel()] }));
    const id = a.responsaveis[0].responsavelId;
    const irmao = chamar(
      'POST',
      'alunos',
      aluno({
        nome: 'Irmão',
        nascimento: menor,
        responsaveis: [responsavel({ responsavelId: id, nome: 'ignorado', telefone: '' })],
      }),
    );
    expect(b.responsaveis).toHaveLength(total + 1);
    chamar('PUT', `responsaveis/${id}`, {
      nome: 'Resp Corrigido',
      telefone: '11 90000-8888',
      email: '',
      endereco: ENDERECO_VAZIO,
    });
    for (const x of [a, irmao])
      expect(chamar('GET', `alunos/${x.id}`).responsaveis[0]).toMatchObject({
        nome: 'Resp Corrigido',
        telefone: '11900008888',
      });
    expect(
      falha(() =>
        chamar('PUT', `responsaveis/${id}`, {
          nome: 'R',
          telefone: '',
          email: '',
          endereco: ENDERECO_VAZIO,
        }),
      ),
    ).toBe('responsavel_obrigatorio');
  });

  it('retorno preserva o histórico e exige novo nivelamento', () => {
    const antes = chamar('GET', 'alunos/1');
    chamar('POST', 'alunos/1/situacao', { situacao: 'DESISTENTE' });
    expect(chamar('GET', 'alunos/1').percursos.every((p) => p.situacao === 'INTERROMPIDO')).toBe(
      true,
    );
    expect(
      falha(() => chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 2, teste })),
    ).toBe('aluno_inativo');
    chamar('POST', 'alunos/1/situacao', { situacao: 'ATIVO' });
    expect(
      falha(() =>
        chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 2, teste: null }),
      ),
    ).toBe('nivelamento_obrigatorio');
    const a = chamar('POST', 'alunos/1/idiomas', { idioma: 'Inglês', livroId: 2, teste });
    expect(a).toMatchObject({ codigo: antes.codigo, situacao: 'ATIVO', exigeNivelamento: false });
    expect(a.movimentos.map((m) => m.tipo)).toEqual([
      'CADASTRO',
      'CONTRATO_MATRICULA',
      'TURMA_SAIDA',
      'TURMA_SAIDA',
      'DESISTENCIA',
      'RETORNO',
      'NIVELAMENTO',
      'IDIOMA',
    ]);
    // O outro idioma continua parado: cada um anda por conta própria.
    expect(a.percursos.find((p) => p.idioma === 'Espanhol')!.situacao).toBe('INTERROMPIDO');
    expect(
      falha(() =>
        chamar('POST', 'alunos/1/idiomas', { idioma: 'Espanhol', livroId: 9, teste: null }),
      ),
    ).toBe('nivelamento_obrigatorio');
  });

  it('livro precisa ser do idioma, e teste é opcional no começo', () => {
    const { id } = chamar('POST', 'alunos', aluno());
    expect(
      falha(() =>
        chamar('POST', `alunos/${id}/idiomas`, { idioma: 'Espanhol', livroId: 1, teste: null }),
      ),
    ).toBe('dados_invalidos');
    chamar('POST', `alunos/${id}/idiomas`, { idioma: 'Inglês', livroId: 1, teste: null });
    expect(
      falha(() =>
        chamar('POST', `alunos/${id}/idiomas`, { idioma: 'Inglês', livroId: 2, teste: null }),
      ),
    ).toBe('idioma_em_curso');
  });

  it('coordenação só consulta; professor não vê alunos de fora das turmas dele', () => {
    entrar('coordenacao');
    expect(chamar<Aluno[]>('GET', 'alunos')).toHaveLength(24);
    expect(falha(() => chamar('POST', 'alunos', aluno()))).toBe('sem_permissao');
    entrar('professor');
    expect(chamar<Aluno[]>('GET', 'alunos').map((a) => a.id)).toEqual([
      1, 2, 3, 7, 9, 13, 15, 19, 20,
    ]);
    expect(chamar('GET', 'alunos/1')).toMatchObject({
      restrito: true,
      cpf: '',
      endereco: ENDERECO_VAZIO,
    });
    expect(falha(() => chamar('GET', 'alunos/5'))).toBe('nao_encontrado');
    expect(falha(() => chamar('GET', 'responsaveis'))).toBe('sem_permissao');
    expect(falha(() => chamar('GET', 'professores'))).toBe('sem_permissao');
  });

  it('importação confere sem gravar e só importa as linhas boas', () => {
    const linha = (v: Record<string, unknown>) => COLUNAS.map((c) => v[c] ?? null);
    const mae = {
      Responsável: 'Mãe Comum',
      Parentesco: 'mãe',
      'Telefone do responsável': '(11) 90000-7777',
    };
    const lidas = interpretar([
      COLUNAS.map((c, i) => (i < 2 ? `${c} *` : c)),
      linha({
        'Nome completo': 'Bia Um',
        'Data de nascimento': new Date(`${menor}T00:00:00Z`),
        ...mae,
      }),
      linha({
        'Nome completo': 'Bia Dois',
        'Data de nascimento': `01/01/${menor.slice(0, 4)}`,
        ...mae,
      }),
      linha({}),
      linha({ 'Nome completo': 'bia um', 'Data de nascimento': menor, ...mae }),
      linha({ 'Nome completo': 'Sem Data', 'Data de nascimento': '31/02/2000', CPF: 123 }),
      linha({ 'Nome completo': 'Menor Só', 'Data de nascimento': menor }),
      linha({ 'Nome completo': b.alunos[0].nome, 'Data de nascimento': b.alunos[0].nascimento }),
    ]);
    const antes = JSON.stringify(b.alunos);
    const previa = chamar<LinhaImportacao[]>('POST', 'alunos/importacao', lidas);
    expect(JSON.stringify(b.alunos)).toBe(antes);
    expect(previa.map((l) => [l.numero, l.erros, l.duplicado])).toEqual([
      [2, [], null],
      [3, [], null],
      [5, [], 'planilha'],
      [6, ['erro_nascimento', 'erro_cpf'], null],
      [7, ['erro_menor'], null],
      [8, [], 'CCA0001'],
    ]);
    const responsaveis = b.responsaveis.length;
    const r = chamar<ResultadoImportacao>('POST', 'alunos/importacao/confirmar', previa);
    expect(r).toEqual({
      importados: [
        { codigo: 'CCA0025', nome: 'Bia Um' },
        { codigo: 'CCA0026', nome: 'Bia Dois' },
      ],
      ignorados: 4,
    });
    expect(b.responsaveis).toHaveLength(responsaveis + 1);
  });

  it('planilha sem as colunas obrigatórias ou vazia é recusada', () => {
    expect(falha(() => interpretar([['Nome completo'], ['A']]))).toBe('planilha_colunas');
    expect(falha(() => interpretar([COLUNAS]))).toBe('planilha_vazia');
  });

  it('professor: disponibilidade não se sobrepõe e ausências são conferidas', () => {
    const {
      id: _i,
      codigo: _c,
      tipo: _t,
      ausencias: _a,
      movimentos: _m,
      ...d
    } = structuredClone(b.equipe[0]);
    const novo = { ...d, nome: 'Prof Nova' };
    expect(falha(() => chamar('POST', 'professores', { ...novo, idiomas: [] }))).toBe(
      'dados_invalidos',
    );
    expect(
      falha(() =>
        chamar('POST', 'professores', {
          ...novo,
          disponibilidade: [
            { dia: 1, inicio: '08:00', fim: '10:00' },
            { dia: 1, inicio: '09:00', fim: '11:00' },
          ],
        }),
      ),
    ).toBe('disponibilidade_sobreposta');
    const p = chamar<Colaborador>('POST', 'professores', {
      ...novo,
      disponibilidade: [
        { dia: 1, inicio: '08:00', fim: '10:00' },
        { dia: 1, inicio: '10:00', fim: '11:00' },
      ],
    });
    expect(p.codigo).toBe('PROF004');
    entrar('coordenacao');
    const ausencia = {
      tipo: 'ATRASO',
      inicio: hojeIso(),
      fim: hojeIso(),
      minutos: null,
      motivo: '',
      justificada: false,
    };
    expect(falha(() => chamar('POST', `professores/${p.id}/ausencias`, ausencia))).toBe(
      'dados_invalidos',
    );
    expect(
      chamar<Colaborador>('POST', `professores/${p.id}/ausencias`, { ...ausencia, minutos: 15 })
        .ausencias,
    ).toHaveLength(1);
    expect(falha(() => chamar('PUT', `professores/${p.id}`, novo))).toBe('sem_permissao');
  });

  it('funcionário: mudança de cargo e setor fica no histórico', () => {
    const f = structuredClone(b.equipe.find((c) => c.codigo === 'FUN003')!);
    const r = chamar<Colaborador>('PUT', `funcionarios/${f.id}`, {
      ...(f as DadosColaborador),
      cargo: 'COORDENACAO',
      setor: 'Pedagógico',
    });
    expect(r.movimentos.slice(1)).toMatchObject([
      { tipo: 'CARGO', dados: { cargo: 'COORDENACAO' } },
      { tipo: 'SETOR', dados: { de: 'Atendimento', para: 'Pedagógico' } },
    ]);
  });
});
