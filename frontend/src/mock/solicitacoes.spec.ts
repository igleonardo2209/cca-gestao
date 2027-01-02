import { Notificacao } from '../app/features/notificacoes/modelos';
import {
  DadosSolicitacao,
  porPrioridade,
  rotuloDe,
  Solicitacao,
} from '../app/features/solicitacoes/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';

const PROVA: DadosSolicitacao = {
  ...{ tipo: 'PROVA', setor: 'SECRETARIA', livroId: 1, prova: '1-2', paginas: '', copias: 12 },
  ...{ turmaId: null, assunto: '', detalhe: 'Grampear', prazo: null, urgente: false },
};

describe('solicitações', () => {
  let b: Banco;
  const entrar = (conta: string) =>
    responder(b, 'POST', '/api/sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
  const pedir = (d: Partial<DadosSolicitacao> = {}) =>
    responder(b, 'POST', '/api/solicitacoes', { ...PROVA, ...d }) as Solicitacao;
  const lista = () => responder(b, 'GET', '/api/solicitacoes', null) as Solicitacao[];
  const mudar = (id: number, situacao: string, texto = '') =>
    responder(b, 'PUT', `/api/solicitacoes/${id}/situacao`, { situacao, texto }) as Solicitacao;
  const avisos = () =>
    (responder(b, 'GET', '/api/notificacoes', null) as { itens: Notificacao[] }).itens.filter(
      (n) => n.tipo === 'SOLICITACAO',
    );
  beforeEach(() => {
    b = bancoDeExemplos();
    entrar('professor');
  });

  it('o pedido do professor chega à secretaria, e só a ela', () => {
    const s = pedir();
    expect(s).toMatchObject({ situacao: 'ABERTA', minha: true, paraMim: false, copias: 12 });
    expect(avisos()).toEqual([]);
    entrar('secretaria');
    expect(lista()).toMatchObject([{ id: s.id, paraMim: true, podeAtender: true, minha: false }]);
    expect(avisos()).toMatchObject([
      { texto: 'SOLICITACAO_NOVA', lida: false, rota: `/solicitacoes/${s.id}` },
    ]);
    entrar('coordenacao');
    expect(lista()).toEqual([]);
    expect(avisos()).toEqual([]);
    expect(() => responder(b, 'GET', `/api/solicitacoes/${s.id}`, null)).toThrow();
    // A direção acompanha tudo, sem ser avisada do que não é para ela.
    entrar('direcao');
    expect(lista()).toMatchObject([{ paraMim: false, podeAtender: true }]);
    expect(avisos()).toEqual([]);
  });
  it('coordenação recebe com os dois perfis', () => {
    for (const cargo of ['COORDENACAO', 'COORDENACAO_PROFESSOR'] as const) {
      b.usuarios.find((u) => u.email.startsWith('coordenacao@'))!.cargo = cargo;
      entrar('professor');
      b.notificacoes = [];
      pedir({ setor: 'COORDENACAO', urgente: true });
      entrar('coordenacao');
      expect(avisos().map((n) => n.texto)).toEqual(['SOLICITACAO_URGENTE']);
    }
  });
  it('do começo ao fim: quem pediu é avisado, e o que terminou não muda mais', () => {
    const { id } = pedir();
    entrar('secretaria');
    mudar(id, 'ANDAMENTO');
    expect(avisos().every((n) => n.lida)).toBe(true);
    responder(b, 'POST', `/api/solicitacoes/${id}/mensagens`, { texto: 'Frente e verso?' });
    const fim = mudar(id, 'CONCLUIDA', 'Na sua gaveta');
    expect(fim.historico.map((p) => p.acao)).toEqual([
      ...['ABERTA', 'ANDAMENTO', 'MENSAGEM', 'CONCLUIDA'],
    ]);
    expect(() => mudar(id, 'RECUSADA', 'x')).toThrow();
    entrar('professor');
    expect(avisos().map((n) => n.texto)).toEqual([
      ...['SOLICITACAO_CONCLUIDA', 'SOLICITACAO_MENSAGEM', 'SOLICITACAO_ANDAMENTO'],
    ]);
  });
  it('quem pediu finaliza depois de realizada ou recusada, e só ele', () => {
    const finalizar = (id: number) =>
      responder(b, 'POST', `/api/solicitacoes/${id}/finalizar`, {}) as Solicitacao;
    const [feita, recusada] = [pedir(), pedir()];
    expect(() => finalizar(feita.id)).toThrow();
    entrar('secretaria');
    expect(mudar(feita.id, 'CONCLUIDA').podeFinalizar).toBe(false);
    mudar(recusada.id, 'RECUSADA', 'Sem papel');
    expect(() => finalizar(feita.id)).toThrow();
    entrar('professor');
    expect(lista().map((s) => s.podeFinalizar)).toEqual([true, true]);
    expect(finalizar(feita.id)).toMatchObject({
      ...{ situacao: 'CONCLUIDA', finalizada: true, podeFinalizar: false },
    });
    expect(finalizar(recusada.id).historico.at(-1)!.acao).toBe('FINALIZADA');
    expect(() => finalizar(feita.id)).toThrow();
    entrar('secretaria');
    expect(lista().map(rotuloDe).sort()).toEqual(['FINALIZADA', 'RECUSADA']);
  });
  it('recusar pede o motivo; cancelar é só de quem pediu', () => {
    const { id } = pedir();
    expect(() => mudar(id, 'CONCLUIDA')).toThrow();
    entrar('secretaria');
    expect(() => mudar(id, 'RECUSADA')).toThrow();
    expect(() => mudar(id, 'CANCELADA')).toThrow();
    entrar('professor');
    expect(mudar(id, 'CANCELADA').situacao).toBe('CANCELADA');
    entrar('secretaria');
    expect(avisos()[0].texto).toBe('SOLICITACAO_CANCELADA');
  });
  it('recusa o que está incompleto ou não existe', () => {
    const errados: Partial<DadosSolicitacao>[] = [
      { livroId: null },
      { livroId: 999 },
      { prova: '2-3' },
      { copias: 0 },
      { copias: 501 },
      { copias: 1.5 },
      { tipo: 'PAGINAS', paginas: '' },
      { tipo: 'PAGINAS', paginas: '8-5' },
      { tipo: 'MATERIAL', assunto: '  ' },
      { prazo: somarDias(hojeIso(), -1) },
      { turmaId: 4 },
      { setor: 'PROFESSOR' as never },
      { detalhe: 'x'.repeat(1001) },
    ];
    for (const e of errados) expect(() => pedir(e), JSON.stringify(e).slice(0, 60)).toThrow();
    expect(b.solicitacoes).toEqual([]);
  });
  it('guarda só o que vale para o tipo', () => {
    expect(pedir({ tipo: 'MATERIAL', assunto: 'Cartolina' })).toMatchObject({
      ...{ livroId: null, prova: null, copias: null, assunto: 'Cartolina' },
    });
    expect(pedir({ tipo: 'PAGINAS', paginas: '1, 3-5', assunto: 'resto' })).toMatchObject({
      ...{ prova: null, paginas: '1, 3-5', assunto: '', livro: 'Interchange Intro' },
    });
  });
  it('na fila, urgente vem antes, depois o prazo, e o encerrado fica no fim', () => {
    const hoje = hojeIso();
    const ids = [
      pedir(),
      pedir({ prazo: somarDias(hoje, 3) }),
      pedir({ prazo: hoje }),
      pedir({ urgente: true }),
      pedir({ urgente: true }),
    ].map((s) => s.id);
    mudar(ids[3], 'CANCELADA');
    const ordem = lista()
      .sort(porPrioridade)
      .map((s) => ids.indexOf(s.id));
    expect(ordem).toEqual([4, 2, 1, 0, 3]);
  });
  it('quem já usava ganha a permissão e o cartão, sem perder as escolhas', () => {
    b.versao = 35;
    delete (b as Partial<Banco>).solicitacoes;
    for (const r of Object.values(b.cargos))
      r.permissoes = r.permissoes.filter((p) => p !== 'solicitacoes:ver');
    b.usuarios[0].painel = { itens: [{ id: 'ativos', tamanho: 'P' }], atalhos: [] };
    migrar(b);
    expect(b).toMatchObject({ versao: VERSAO_BANCO, solicitacoes: [] });
    for (const r of Object.values(b.cargos)) expect(r.permissoes).toContain('solicitacoes:ver');
    expect(b.usuarios[0].painel.itens.map((i) => i.id)).toEqual([
      'proximo_livro',
      'solicitacoes',
      'ativos',
    ]);
  });
});
