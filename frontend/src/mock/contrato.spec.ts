import contrato from '../../../backend/src/test/resources/permissoes-das-telas.json';
import contratoDaEscola from '../../../backend/src/main/resources/contrato-inicial.json';
import livros from '../../../backend/src/test/resources/livros-das-telas.json';
import relatorios from '../../../backend/src/test/resources/relatorios-das-telas.json';
import { contratoInicial } from '../app/features/matriculas/texto-contrato';
import { Relatorio, RELATORIOS } from '../app/features/relatorios/modelos';
import { PERMISSOES } from '../app/features/usuarios/modelos';
import { responder } from './api-simulada';
import { bancoDaEscola, bancoDeExemplos, CARGOS_PADRAO } from './dados';

/** O servidor confere o mesmo arquivo em CatalogoTest: mudar permissão exige mudar os três lugares. */
describe('permissões iguais às do servidor', () => {
  it('catálogo', () => {
    expect(JSON.parse(JSON.stringify(PERMISSOES))).toEqual(contrato.catalogo);
  });

  it('ponto de partida de cada cargo', () => {
    const ordem = PERMISSOES.map((p) => p.codigo);
    const padrao = Object.fromEntries(
      Object.entries(CARGOS_PADRAO).map(([cargo, r]) => [
        cargo,
        { alcance: r.alcance, permissoes: ordem.filter((c) => r.permissoes.includes(c)) },
      ]),
    );
    expect(padrao).toEqual(contrato.padrao);
  });
});

/** LivrosTest confere o mesmo arquivo com o que a migration grava. */
it('livros e avaliações iguais aos do servidor', () => {
  const b = bancoDaEscola();
  expect(JSON.parse(JSON.stringify({ idiomas: b.idiomas, livros: b.livros }))).toEqual(livros);
});

/** O servidor começa com este arquivo: a cláusula não pode ficar diferente em um dos lados. */
it('texto e modelos do contrato iguais aos do servidor', () => {
  expect(contratoInicial()).toEqual(contratoDaEscola);
});

/** RelatoriosTest confere o mesmo arquivo com o que o servidor responde. */
it('relatórios com as mesmas permissões e colunas do servidor', () => {
  const b = bancoDeExemplos();
  responder(b, 'POST', '/api/sessao', {
    email: 'direcao@demo.example',
    senha: 'demo-cca-2027',
  });
  const ids = (l: Relatorio['colunas']) => l.map((c) => `${c.id}:${c.tipo}`);
  const daqui = RELATORIOS.map((d) => {
    const r = responder(b, 'POST', `/api/relatorios/${d.id}`, {}) as Relatorio;
    return {
      id: d.id,
      exige: d.exige,
      periodo: d.filtros.includes('periodo'),
      colunas: ids(r.colunas),
      resumo: ids(r.resumo),
    };
  });
  expect(daqui).toEqual(relatorios);
});
