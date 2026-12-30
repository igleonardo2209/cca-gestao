import contrato from '../../../backend/src/test/resources/permissoes-das-telas.json';
import { PERMISSOES } from '../app/features/usuarios/modelos';
import { CARGOS_PADRAO } from './dados';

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
