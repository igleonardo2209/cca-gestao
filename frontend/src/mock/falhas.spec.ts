import { FalhaDoSistema } from '../app/features/falhas/modelos';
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
