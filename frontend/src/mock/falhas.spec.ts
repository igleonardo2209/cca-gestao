import { FalhaDoSistema, ResumoDasFalhas } from '../app/features/falhas/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

describe('falhas do sistema', () => {
  let b: Banco;
  const chamar = <T = unknown>(metodo: string, caminho: string, corpo: unknown = null): T =>
    responder(b, metodo, `/api/${caminho}`, corpo) as T;
  const erro = (tipo: string, resto = {}) =>
    chamar('POST', 'erros', { tipo, tela: '/alunos/n', onde: ['a.js:1:2'], ...resto });
  const lista = () => chamar<FalhaDoSistema[]>('GET', 'falhas');
  const naoLidos = () => b.notificacoes.filter((n) => n.texto === 'FALHA_NO_SISTEMA' && !n.lida);

  beforeEach(() => {
    localStorage.clear();
    b = bancoDeExemplos();
    b.usuarios.find((u) => u.cargo === 'SECRETARIA')!.cargo = 'ADMINISTRADOR';
    chamar('POST', 'sessao', { email: 'secretaria@demo.example', senha: 'demo-cca-2027' });
  });

  it('junta as repetidas e avisa só o administrador, uma vez', () => {
    erro('TypeError');
    erro('TypeError');
    erro('VersaoAntiga');
    erro('api', { codigo: 'servidor' });
    expect(lista().map((f) => [f.causa, f.onde, f.vezes])).toEqual(
      expect.arrayContaining([
        ['TELA', '/alunos/n', 2],
        ['VERSAO_ANTIGA', '', 1],
      ]),
    );
    expect(lista()).toHaveLength(2);
    expect(naoLidos()).toHaveLength(1);
    const adm = b.usuarios.find((u) => u.cargo === 'ADMINISTRADOR')!;
    expect(naoLidos()[0].colaboradorId).toBe(adm.colaboradorId);
  });

  it('conta incidentes, em andamento e resolvidos por mês', () => {
    const resumo = () => chamar<ResumoDasFalhas>('GET', 'falhas/resumo');
    erro('TypeError');
    const { id } = lista()[0];
    expect(resumo()).toMatchObject({ incidentes: 1, emAndamento: 0, resolvidos: 0 });
    chamar('PUT', `falhas/${id}/andamento`, { emAndamento: true });
    expect(lista()[0].andamento?.por).toBeTruthy();
    expect(resumo()).toMatchObject({ incidentes: 0, emAndamento: 1, resolvidos: 0 });
    chamar('PUT', `falhas/${id}`, { nota: '' });
    b.resolucoes.push('2020-01-01T12:00:00Z');
    const r = resumo();
    expect(r).toMatchObject({ incidentes: 0, emAndamento: 0, resolvidos: 1 });
    expect(r.meses).toHaveLength(12);
    expect(r.meses.at(-1)!.resolvidos).toBe(1);
    expect(() => chamar('PUT', `falhas/${id}/andamento`, { emAndamento: true })).toThrow();
  });

  it('resolvida sai da lista, dá baixa no aviso e volta se acontecer de novo', async () => {
    erro('TypeError');
    const { id } = lista()[0];
    const f = chamar<FalhaDoSistema>('PUT', `falhas/${id}`, { nota: ' Corrigida ' });
    expect(f).toMatchObject({ aberta: false, resolvida: { nota: 'Corrigida' } });
    expect(naoLidos()).toHaveLength(0);
    expect(() => chamar('PUT', `falhas/${id}`, { nota: '' })).toThrow();
    await new Promise((r) => setTimeout(r, 5));
    erro('TypeError');
    expect(lista()[0]).toMatchObject({ aberta: true, voltou: true, vezes: 2 });
    expect(naoLidos()).toHaveLength(1);
  });
});
