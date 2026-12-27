import { menuPermitido } from '../app/core/sessao.service';
import { responder } from './api-simulada';
import { Banco, bancoInicial, PERMISSOES } from './dados';

const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo: string }).codigo;
  }
  return 'aceitou';
};

describe('API simulada', () => {
  let b: Banco;
  const entrar = (conta: string, senha = 'demo-cca-2027') =>
    responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha });
  const gravar = (id: number, criterios: [string, number, (number | null)?][], ativar: boolean) =>
    responder(b, 'PUT', `/api/materiais/${id}/criterios`, {
      mediaMinima: 60,
      ativar,
      criterios: criterios.map(([nome, pontos, minimo = null]) => ({ nome, pontos, minimo })),
    });
  beforeEach(() => (b = bancoInicial()));

  it('bloqueia a conta no quinto erro, mesmo com a senha certa depois', () => {
    for (let i = 1; i <= 4; i++) expect(falha(() => entrar('direcao', 'x'))).toBe('credenciais');
    expect(falha(() => entrar('direcao', 'x'))).toBe('conta_bloqueada');
    expect(falha(() => entrar('direcao'))).toBe('conta_bloqueada');
  });

  it('zera a contagem de erros ao entrar', () => {
    for (let i = 0; i < 4; i++) falha(() => entrar('direcao', 'x'));
    entrar('direcao');
    expect(falha(() => entrar('direcao', 'x'))).toBe('credenciais');
  });

  it('recusa chamadas sem sessão', () => {
    expect(falha(() => responder(b, 'GET', '/api/materiais', null))).toBe('sessao_expirada');
  });

  it('professor consulta critérios, mas não altera', () => {
    entrar('professor');
    expect(responder(b, 'GET', '/api/materiais', null)).toHaveLength(5);
    expect(falha(() => gravar(3, [['Prova', 100]], true))).toBe('sem_permissao');
  });

  it('só ativa critérios que somam 100, mas guarda rascunho incompleto', () => {
    entrar('secretaria');
    expect(
      falha(() =>
        gravar(
          3,
          [
            ['Prova escrita', 20],
            ['Projeto', 79.5],
          ],
          true,
        ),
      ),
    ).toBe('total_diferente_100');
    gravar(3, [['Prova escrita', 20]], false);
    expect(b.materiais[2]).toMatchObject({
      ativo: null,
      rascunho: { criterios: [{ nome: 'Prova escrita' }] },
    });
    gravar(
      3,
      [
        ['A', 33.3],
        ['B', 33.3],
        ['C', 33.4],
      ],
      true,
    );
    expect(b.materiais[2]).toMatchObject({ ativo: { versao: 1 }, rascunho: null });
  });

  it('ativar de novo cria outra versão', () => {
    entrar('coordenacao');
    gravar(1, [['Prova escrita', 100, 60]], true);
    expect(b.materiais[0].ativo?.versao).toBe(2);
  });

  it('recusa mínimo acima dos pontos, nome repetido e valor negativo', () => {
    entrar('direcao');
    expect(falha(() => gravar(1, [['Prova', 25, 26]], false))).toBe('dados_invalidos');
    expect(
      falha(() =>
        gravar(
          1,
          [
            ['Prova', 25],
            ['prova ', 25],
          ],
          false,
        ),
      ),
    ).toBe('dados_invalidos');
    expect(falha(() => gravar(1, [['Prova', -5]], false))).toBe('dados_invalidos');
  });

  it('traz os critérios e mínimos informados pela escola', () => {
    const [interchange, passages] = b.materiais;
    expect(interchange.ativo!.criterios.map((c) => [c.pontos, c.minimo])).toEqual([
      [25, 16],
      [25, null],
      [20, null],
      [15, null],
      [15, null],
    ]);
    expect(passages.ativo!.criterios.map((c) => [c.pontos, c.minimo])).toEqual([
      [50, 20],
      [25, null],
      [10, null],
      [10, null],
      [5, null],
    ]);
  });

  it('monta o menu conforme o cargo', () => {
    const ids = (c: keyof typeof PERMISSOES) =>
      menuPermitido(PERMISSOES[c]).flatMap((g) => g.itens.map((i) => i.id));
    expect(ids('DIRECAO')).toHaveLength(18);
    expect(ids('PROFESSOR')).not.toEqual(expect.arrayContaining(['usuarios']));
    for (const c of ['COORDENACAO', 'SECRETARIA', 'PROFESSOR'] as const)
      for (const restrito of ['usuarios', 'seguranca', 'configuracoes'])
        expect(ids(c)).not.toContain(restrito);
    expect(menuPermitido({})).toEqual([]);
  });
});
