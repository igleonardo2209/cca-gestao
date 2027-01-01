import { responder } from './api-simulada';
import { bancoDeExemplos } from './dados';

const CARGOS = {
  D: 'direcao',
  C: 'coordenacao',
  S: 'secretaria',
  P: 'professor',
  T: 'ccapainelrecep',
};
type Letra = keyof typeof CARGOS;

/**
 * Quem passa em cada operação, com as permissões de fábrica: Direção, Coordenação, Secretaria, Professor e TV.
 * O administrador passa em todas; as que têm A são só dele.
 * A turma 1 é do professor de exemplo; a 4 e o aluno 5 não são. Operação nova entra aqui e, na Fase 6, no teste do servidor.
 */
const MATRIZ = `
GET /alunos                                      DCSP
POST /alunos                                     DS
GET /alunos/1                                    DCSP
PUT /alunos/1                                    DS
GET /alunos/1/anotacoes                          DCSP
POST /alunos/1/anotacoes                         DCP
DELETE /alunos/1/anotacoes/1                     DCP
PUT /alunos/1/anotacoes/1                        P
POST /alunos/1/idiomas                           DS
POST /alunos/1/idiomas/interromper               DS
DELETE /alunos/1/imagem                          DS
POST /alunos/1/imagem                            DS
POST /alunos/1/situacao                          DS
GET /alunos/5/anotacoes                          DCS
POST /alunos/5/anotacoes                         DC
GET /alunos/5                                    DCS
POST /alunos/importacao                          DS
POST /alunos/importacao/confirmar                DS
GET /andamento                                   DCSP
GET /aniversariantes                             DCSP
GET /anos                                        DCSP
POST /anos                                       D
GET /anos/{ano}                                  DCSP
PUT /anos/{ano}                                  D
POST /arquivos                                   DCSP
GET /arquivos/1                                  DCSP
POST /erros                                      DCSPT
GET /falhas                                      A
PUT /falhas/1                                    A
GET /aulas/minhas                                DP
GET /backups                                     D
POST /backups                                    D
POST /backups/1/restauracao                      D
DELETE /backups/restauracoes/1                   D
GET /calendario                                  DCSP
GET /comunicados                                 DCSP
POST /comunicados                                DS
DELETE /comunicados/1                            DS
GET /comunicados/1                               DCSP
PUT /comunicados/1                               DS
POST /comunicados/1/leitura                      DCSP
GET /configuracoes                               D
PUT /configuracoes/contrato                      D
PUT /configuracoes/instituicao                   D
PUT /configuracoes/regras                        D
PUT /configuracoes/seguranca                     D
POST /conta/dois-fatores                         DCSP
PUT /conta/dois-fatores                          DCSP
POST /conta/dois-fatores/desligar                DCSP
PUT /conta/preferencias                          DCSP
GET /conta/seguranca                             DCSP
PUT /conta/senha                                 DCSP
DELETE /conta/sessoes                            DCSP
DELETE /conta/sessoes/1                          DCSP
GET /correcoes                                   DC
POST /correcoes/1                                DC
GET /documentos                                  DS
POST /documentos                                 DS
GET /documentos/1                                DS
GET /documentos/alunos                           DS
GET /documentos/opcoes/1                         DS
POST /documentos/previa                          DS
POST /eventos                                    DCS
DELETE /eventos/1                                DCS
GET /eventos/1                                   DCSP
PUT /eventos/1                                   DCS
DELETE /fotos/alunos/1                           DS
GET /fotos/alunos/1                              DCSP
PUT /fotos/alunos/1                              DS
DELETE /fotos/equipe/5                           DCS
PUT /fotos/equipe/5                              DCS
GET /frequencia                                  DCSP
GET /funcionarios                                DS
POST /funcionarios                               DS
GET /funcionarios/4                              DS
PUT /funcionarios/4                              DS
GET /idiomas                                     DCSP
GET /lgpd                                        D
POST /lgpd/anonimizacao                          D
POST /lgpd/exportacao                            D
POST /lgpd/pedidos                               D
GET /lgpd/pedidos/1                              D
PUT /lgpd/pedidos/1                              D
GET /lgpd/titulares                              D
GET /livros                                      DCSP
POST /livros                                     DCS
GET /livros/1                                    DCSP
PUT /livros/1                                    DCS
DELETE /livros/1/rascunho                        DCS
GET /matriculas                                  DS
POST /matriculas                                 DS
GET /matriculas/1                                DS
PUT /matriculas/1/assinatura                     DS
POST /matriculas/1/cancelamento                  DS
GET /matriculas/aluno/1                          DS
GET /matriculas/alunos                           DS
GET /matriculas/opcoes/1                         DS
PUT /matriculas/periodo                          D
POST /matriculas/previa                          DS
GET /mural                                       DCSP
GET /notas                                       DCSP
GET /notificacoes                                DCSP
PUT /notificacoes/1                              DCSP
POST /notificacoes/lidas                         DCSP
PUT /notificacoes/preferencias                   DCSP
GET /painel                                      DCSP
GET /painel/graficos                             DCSP
DELETE /painel/preferencias                      DCSP
PUT /painel/preferencias                         DCSP
GET /permissoes/PROFESSOR                        D
PUT /permissoes/PROFESSOR                        D
GET /planejamento                                DCP
GET /planejamento/pendencias                     DCP
GET /professores                                 DCS
POST /professores                                DS
GET /professores/1                               DCS
PUT /professores/1                               DS
POST /professores/1/ausencias                    DCS
DELETE /professores/1/ausencias/1                DCS
GET /relatorios                                  DCS
POST /relatorios/alunos                          DCS
POST /relatorios/ausencias                       DCS
POST /relatorios/notas                           DCS
GET /reposicoes                                  DCSP
POST /reposicoes                                 DCSP
PUT /reposicoes/1                                DCSP
DELETE /reposicoes/1                             DCSP
PUT /reposicoes/1/resultado                      DCP
GET /responsaveis                                DCS
GET /responsaveis/1                              DCS
PUT /responsaveis/1                              DS
GET /riscos                                      DCSP
GET /seguranca                                   D
GET /seguranca/acessos                           D
PUT /seguranca/alertas/1                         D
GET /seguranca/auditoria                         D
GET /seguranca/sessoes                           D
DELETE /seguranca/sessoes/1                      D
GET /turmas                                      DCSP
POST /turmas                                     DS
GET /turmas/1                                    DCSP
PUT /turmas/1                                    DS
POST /turmas/1/alunos                            DS
DELETE /turmas/1/alunos/1                        DS
PUT /turmas/1/alunos/1                           DS
GET /turmas/1/andamento                          DCSP
GET /turmas/1/aulas                              DCSP
DELETE /turmas/1/aulas/{dia}                     DC
GET /turmas/1/aulas/{dia}                        DCSP
POST /turmas/1/aulas/{dia}                       DP
PUT /turmas/1/aulas/{dia}/conteudo               DP
PUT /turmas/1/aulas/{dia}/tarefa                 DP
POST /turmas/1/aulas/{dia}/correcoes             DCP
POST /turmas/1/aulas/{dia}/justificativas        DSP
GET /turmas/1/boletins/{aluno}                   DCSP
POST /turmas/1/boletins/{aluno}/observacoes      DCP
DELETE /turmas/1/boletins/{aluno}/observacoes/1  DCP
GET /turmas/1/candidatos                         DS
POST /turmas/1/encerrar                          DS
GET /turmas/1/fechamento                         DCSP
POST /turmas/1/fechamento#CONFIRMAR              D
POST /turmas/1/fechamento#FINALIZAR              DCP
POST /turmas/1/fechamento#REVISAR                DC
POST /turmas/1/fechamento/reabrir                DC
PUT /turmas/1/meta                               DCP
GET /turmas/1/notas                              DCSP
GET /turmas/1/notas/1                            DCSP
PUT /turmas/1/notas/1                            DCP
POST /turmas/1/notas/1/avaliacoes                DCP
DELETE /turmas/1/notas/1/avaliacoes/1            DCP
PUT /turmas/1/notas/1/avaliacoes/1               DCP
POST /turmas/1/notas/1/recuperacoes              DCP
DELETE /turmas/1/notas/1/recuperacoes/1/1        DCP
GET /turmas/1/planos/{dia}                       DCP
PUT /turmas/1/planos/{dia}                       DP
POST /turmas/1/planos/{dia}/comentarios          DC
POST /turmas/1/substituicoes                     DS
DELETE /turmas/1/substituicoes/1                 DS
GET /turmas/1/tarefas                            DCSP
POST /turmas/1/transferencias                    DS
GET /turmas/2                                    DCSP
GET /turmas/3                                    DCSP
GET /turmas/4                                    DCS
DELETE /turmas/4/aulas/{dia}                     DC
GET /turmas/4/aulas/{dia}                        DCS
POST /turmas/4/aulas/{dia}                       D
PUT /turmas/4/aulas/{dia}/conteudo               D
PUT /turmas/4/aulas/{dia}/tarefa                 D
POST /turmas/4/aulas/{dia}/correcoes             DC
POST /turmas/4/aulas/{dia}/justificativas        DS
GET /turmas/4/boletins/{aluno}                   DCS
POST /turmas/4/boletins/{aluno}/observacoes      DC
DELETE /turmas/4/boletins/{aluno}/observacoes/1  DC
POST /turmas/4/fechamento#FINALIZAR              DC
GET /turmas/4/notas/1                            DCS
PUT /turmas/4/notas/1                            DC
POST /turmas/4/notas/1/avaliacoes                DC
DELETE /turmas/4/notas/1/avaliacoes/1            DC
PUT /turmas/4/notas/1/avaliacoes/1               DC
POST /turmas/4/notas/1/recuperacoes              DC
DELETE /turmas/4/notas/1/recuperacoes/1/1        DC
GET /turmas/4/planos/{dia}                       DC
PUT /turmas/4/planos/{dia}                       D
POST /turmas/4/planos/{dia}/comentarios          DC
GET /turmas/4/tarefas                            DCS
GET /turmas/5                                    DCS
GET /turmas/6                                    DCS
GET /usuarios                                    D
POST /usuarios                                   D
GET /usuarios/1                                  D
PUT /usuarios/1                                  D
POST /usuarios/1/desbloqueio                     D
POST /usuarios/1/dois-fatores/desligar           D
POST /usuarios/1/senha                           D
PUT /usuarios/1/situacao                         D
GET /usuarios/disponiveis                        D
POST /champions/criterios                        DS
DELETE /champions/criterios/1                    DS
PUT /champions/criterios/1                       DS
GET /champions/historico/geral                   DCSP
GET /champions/semanas/2026-01-05                DCSP
PUT /champions/semanas/2026-01-05/turmas/1       DCSP
GET /clube                                       DCSP
POST /clube                                      DCSP
GET /clube/1                                     DCSP
PUT /clube/1                                     DCSP
DELETE /clube/1                                  DCSP
PUT /clube/1/presencas/1                         DCSP
DELETE /clube/1/presencas/1                      DCSP
GET /solicitacoes                                DCSP
POST /solicitacoes                               DCSP
GET /solicitacoes/opcoes                         DCSP
GET /solicitacoes/1                              DSP
PUT /solicitacoes/1/situacao                     DS
POST /solicitacoes/1/mensagens                   DSP
GET /thematic                                    DCSP
POST /thematic                                   DCSP
GET /thematic/1                                  DCSP
PUT /thematic/1                                  DCSP
DELETE /thematic/1                               DCSP
PUT /thematic/1/notas                            DCP
GET /thematic/2                                  DCS
GET /thematic/dias/2027-01-04                    DCSP
GET /thematic/turmas/1                           DCSP
GET /thematic/turmas/4                           DCS
GET /clube/alunos/1                              DCSP
GET /clube/alunos/5                              DCS
GET /gerador                                     DCSP
POST /gerador/livros                             DCSP
DELETE /gerador/livros/1                         DCSP
PUT /gerador/livros/1                            DCSP
POST /gerador/materiais                          DCSP
DELETE /gerador/materiais/1                      DCSP
GET /tv                                          DCSPT
PUT /tv/ajustes                                  DS
POST /tv/avisos                                  DS
DELETE /tv/avisos/1                              DS
PUT /tv/avisos/1                                 DS
GET /tv/controle                                 DCSP
GET /tv/fotos/alunos/1                           DCSPT
POST /usuarios/tv                                D
`;
const linhas = MATRIZ.trim()
  .split('\n')
  .map((l) => {
    const [, op, quem] = /^(\w+ \S+)\s+([DCSPTA-]+)$/.exec(l)!;
    return [op, quem] as const;
  });

function tentar(op: string, conta?: string): string {
  const b = bancoDeExemplos();
  b.thematics = [1, 4].map((turmaId, i) => ({
    ...{ id: i + 1, turmaId, ciclo: null, data: '2026-01-01', tema: '', provas: [], notas: [] },
    ...{ por: 'Teste', em: '' },
  }));
  b.falhas = [
    {
      ...{ id: 1, chave: 'x', causa: 'TELA', onde: '/alunos', detalhe: '', pedido: null },
      ...{
        vezes: 1,
        primeira: '2026-01-01',
        ultima: '2026-01-01',
        andamento: null,
        resolvida: null,
      },
    },
  ];
  // Do professor para a secretaria.
  const professor = b.usuarios.find((x) => x.email === 'professor@demo.example')!;
  b.solicitacoes = [
    {
      ...{ id: 1, autorId: professor.colaboradorId, por: professor.nome, em: '', historico: [] },
      ...{ tipo: 'OUTRO', setor: 'SECRETARIA', livroId: null, prova: null, paginas: '' },
      ...{ copias: null, turmaId: null, assunto: 'Teste', detalhe: '', prazo: null },
      ...{ urgente: false, situacao: 'ABERTA' },
    },
  ];
  const [metodo, modelo, acao] = op.split(/[ #]/);
  const turma = b.turmas.find((t) => t.id === Number(/turmas\/(\d+)/.exec(modelo)?.[1]));
  const url = modelo
    .replace('{dia}', () => b.aulas.find((a) => a.turmaId === turma!.id)!.data)
    .replace('{aluno}', () => String(turma!.vinculos[0].alunoId))
    .replace('{ano}', String(new Date().getFullYear()));
  // O acesso da direção com o cargo de administrador: a pessoa é a mesma, o cargo não.
  if (conta === 'administrador')
    Object.assign(
      b.usuarios.find((x) => x.cargo === 'DIRECAO')!,
      {
        cargo: 'ADMINISTRADOR',
        usuario: conta,
      },
    );
  try {
    if (conta)
      responder(b, 'POST', '/api/sessao', {
        email: [CARGOS.T, 'administrador'].includes(conta) ? conta : `${conta}@demo.example`,
        senha: 'demo-cca-2027',
      });
    responder(b, metodo, `/api${url}`, metodo === 'GET' ? null : { acao });
  } catch (e) {
    // Fora do alcance responde "não encontrado", para não revelar que existe.
    const { status } = e as { status?: number };
    if (status === 401 || status === 403) return String(status);
    if (status === 404 && /solicitacoes/.test(url)) return '404';
    if (status === 404 && conta === 'professor' && /turmas\/[456]|alunos\/5|thematic\/2/.test(url))
      return '404';
  }
  return 'passou';
}

beforeEach(() => {
  // Em janeiro ainda não há aula dada: a data não pode ser a de quando o teste roda.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
});
afterEach(() => vi.useRealTimers());

describe('matriz de permissões da API', () => {
  it('sem entrar, nada responde', () => {
    for (const [op] of linhas) expect(tentar(op), op).toBe('401');
  });
  it('o administrador passa em todas as operações, sem nenhuma recusa', () => {
    expect(linhas.filter(([op]) => tentar(op, 'administrador') !== 'passou')).toEqual([]);
  });
  for (const letra of Object.keys(CARGOS) as Letra[])
    it(`${CARGOS[letra]} alcança só o que é do cargo`, () => {
      const errados = linhas.filter(
        ([op, quem]) => (tentar(op, CARGOS[letra]) === 'passou') !== quem.includes(letra),
      );
      expect(errados).toEqual([]);
    });
});
