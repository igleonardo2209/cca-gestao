import {
  PainelBackups,
  PainelLgpd,
  PedidoLgpd,
  SecaoExportada,
  Titular,
} from '../app/features/seguranca/privacidade';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

let b: Banco;
const SENHA = 'demo-cca-2027';
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: SENHA });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const FOTO = { imagem: 'data:image/jpeg;base64,/9j/4AAQ' };
const menorCom = () => b.alunos.find((a) => a.responsaveis.length && a.nascimento > '2011')!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
  entrar('direcao');
});
afterEach(() => vi.useRealTimers());

describe('backups', () => {
  const FORTE = { motivo: 'Turma apagada', senha: SENHA, palavra: 'RESTAURAR' };
  it('só a direção; o manual entra na lista', () => {
    const antes = chamar<PainelBackups>('GET', 'backups');
    expect(antes.ultimoTeste).toBeTruthy();
    expect(chamar<PainelBackups>('POST', 'backups').backups[0].tipo).toBe('MANUAL');
    entrar('coordenacao');
    expect(falha(() => chamar('GET', 'backups'))).toBe('sem_permissao');
  });
  it('restaurar pede motivo, senha e palavra, e não muda nada no sistema', () => {
    const bom = b.backups.find((x) => x.situacao === 'CONCLUIDO')!.id;
    const ruim = b.backups.find((x) => x.situacao === 'FALHOU')!.id;
    const pedir = (id: number, e: object) =>
      falha(() => chamar('POST', `backups/${id}/restauracao`, { ...FORTE, ...e }));
    expect(pedir(bom, { motivo: ' ' })).toBe('dados_invalidos');
    expect(pedir(bom, { senha: 'x' })).toBe('senha_atual_incorreta');
    expect(pedir(bom, { palavra: 'restaurar' })).toBe('palavra_incorreta');
    expect(pedir(ruim, {})).toBe('backup_invalido');
    const alunos = structuredClone(b.alunos);
    expect(pedir(bom, {})).toBe('aceitou');
    expect(b.alunos).toEqual(alunos);
    expect(pedir(bom, {})).toBe('restauracao_aberta');
    chamar('DELETE', 'backups/restauracoes/1');
    expect(falha(() => chamar('DELETE', 'backups/restauracoes/1'))).toBe('restauracao_encerrada');
    expect(pedir(bom, {})).toBe('aceitou');
  });
});

describe('autorização de imagem', () => {
  it('de menor, só um responsável dele; a retirada apaga a foto e impede outra', () => {
    const a = menorCom();
    const url = `alunos/${a.id}/imagem`;
    const quem = a.responsaveis[0].responsavelId;
    entrar('secretaria');
    chamar('PUT', `fotos/alunos/${a.id}`, FOTO);
    entrar('direcao');
    expect(chamar<PainelLgpd>('GET', 'lgpd').semAutorizacao.map((x) => x.id)).toEqual([a.id]);
    entrar('secretaria');
    const autorizar = (responsavelId: number | null, data = '2027-03-01') =>
      falha(() => chamar('POST', url, { responsavelId, data }));
    expect(autorizar(null)).toBe('imagem_menor');
    expect(autorizar(9999)).toBe('dados_invalidos');
    expect(autorizar(quem, '2027-03-11')).toBe('dados_invalidos');
    expect(autorizar(quem)).toBe('aceitou');
    expect(autorizar(quem)).toBe('imagem_autorizada');
    chamar('DELETE', url);
    expect(b.fotos).toEqual([]);
    expect(falha(() => chamar('PUT', `fotos/alunos/${a.id}`, FOTO))).toBe('imagem_revogada');
    expect(autorizar(quem)).toBe('aceitou');
    expect(falha(() => chamar('PUT', `fotos/alunos/${a.id}`, FOTO))).toBe('aceitou');
    entrar('professor');
    expect(autorizar(quem)).toBe('sem_permissao');
  });
});

describe('LGPD', () => {
  const pedir = (tipo = 'EXCLUSAO', id = 2) =>
    chamar<PedidoLgpd>('POST', 'lgpd/pedidos', {
      tipo,
      titular: { tipo: 'alunos', id },
      solicitante: 'Mãe do aluno',
      detalhe: 'x',
    });
  it('pedido tem prazo de 15 dias e se conclui uma vez, com resposta', () => {
    const p = pedir('ACESSO');
    expect(p).toMatchObject({ prazo: '2027-03-25', situacao: 'ABERTO' });
    const concluir = (resposta: string) =>
      falha(() => chamar('PUT', `lgpd/pedidos/${p.id}`, { situacao: 'ATENDIDO', resposta }));
    expect(concluir('')).toBe('dados_invalidos');
    expect(concluir('Entregue')).toBe('aceitou');
    expect(concluir('De novo')).toBe('pedido_concluido');
    entrar('secretaria');
    expect(falha(() => pedir())).toBe('sem_permissao');
  });
  it('a exportação traz os dados da pessoa e fica na auditoria', () => {
    const s = chamar<SecaoExportada[]>('POST', 'lgpd/exportacao', { tipo: 'alunos', id: 2 });
    expect(s[0].linhas[0]).toContain(b.alunos.find((a) => a.id === 2)!.nome);
    s.forEach((x) => x.linhas.forEach((l) => expect(l).toHaveLength(x.colunas.length)));
    expect(b.auditoria.at(-1)).toMatchObject({ acao: 'EXPORTOU' });
    for (const x of [...b.responsaveis.map((r) => ['responsaveis', r.id]), ['equipe', 1]])
      expect(falha(() => chamar('POST', 'lgpd/exportacao', { tipo: x[0], id: x[1] }))).toBe(
        'aceitou',
      );
  });
  it('anonimizar apaga a pessoa de todo o sistema e mantém as notas', () => {
    const id = b.notas[0].alunoId;
    const a = b.alunos.find((x) => x.id === id)!;
    const f = chamar<Record<string, unknown>>('GET', `alunos/${id}`);
    chamar('PUT', `alunos/${id}`, {
      ...f,
      cpf: '52998224725',
      observacao: 'segredo-da-familia',
      telefone: '11987651234',
    });
    chamar('POST', 'documentos', { tipo: 'MATRICULA', alunoId: id });
    pedir('EXCLUSAO', id);
    const nome = a.nome;
    const notas = b.notas.filter((n) => n.alunoId === id).length;
    const confirmar = (e = {}) =>
      falha(() =>
        chamar('POST', 'lgpd/anonimizacao', {
          tipo: 'alunos',
          id,
          senha: SENHA,
          palavra: 'ANONIMIZAR',
          ...e,
        }),
      );
    expect(confirmar()).toBe('titular_ativo');
    chamar('POST', `alunos/${id}/situacao`, { situacao: 'INATIVO' });
    expect(confirmar({ palavra: '' })).toBe('palavra_incorreta');
    expect(confirmar({ senha: '' })).toBe('senha_atual_incorreta');
    expect(confirmar()).toBe('aceitou');
    const tudo = JSON.stringify(b);
    for (const x of [nome, '52998224725', 'segredo-da-familia', '11987651234'])
      expect(tudo).not.toContain(x);
    expect(b.notas.filter((n) => n.alunoId === id)).toHaveLength(notas);
    expect(confirmar()).toBe('anonimizado');
    expect(falha(() => chamar('POST', `alunos/${id}/situacao`, { situacao: 'ATIVO' }))).toBe(
      'anonimizado',
    );
    // As telas que juntam dados continuam abrindo.
    for (const r of ['alunos', `alunos/${id}`, 'turmas', 'painel', 'lgpd', 'seguranca/auditoria'])
      expect(falha(() => chamar('GET', r))).toBe('aceitou');
  });
  it('responsável com aluno ativo e pessoa da equipe não são anonimizados', () => {
    const l = chamar<Titular[]>('GET', 'lgpd/titulares');
    const r = b.alunos.find((a) => a.situacao === 'ATIVO' && a.responsaveis.length)!
      .responsaveis[0];
    expect(l.find((t) => t.tipo === 'responsaveis' && t.id === r.responsavelId)).toMatchObject({
      anonimizavel: false,
    });
    expect(l.filter((t) => t.tipo === 'equipe' && t.anonimizavel)).toEqual([]);
    expect(falha(() => chamar('POST', 'lgpd/anonimizacao', { tipo: 'equipe', id: 1 }))).toBe(
      'dados_invalidos',
    );
  });
  it('quem saiu há mais tempo que o prazo aparece para a direção decidir', () => {
    const a = b.alunos.find((x) => x.situacao !== 'ATIVO')!;
    const vencidos = () => chamar<PainelLgpd>('GET', 'lgpd').vencidos.map((x) => x.id);
    expect(vencidos()).not.toContain(a.id);
    a.movimentos.forEach((m) => (m.em = '2020-01-01T10:00:00.000Z'));
    a.entrada = '2019-01-01';
    expect(vencidos()).toContain(a.id);
    b.configuracao.seguranca.retencaoAnos = 10;
    expect(vencidos()).not.toContain(a.id);
  });
});
