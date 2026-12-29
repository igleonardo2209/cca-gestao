import pt from '../../../../public/i18n/pt-BR.json';
import { bancoDeExemplos, permissoesDe } from '../../../mock/dados';
import { assuntosPara } from './passos';

describe('tutorial', () => {
  const b = bancoDeExemplos();
  const de = (cargo: string) =>
    assuntosPara(
      permissoesDe(
        b,
        b.usuarios.find((u) => u.cargo === cargo)!,
      ),
    );
  const ids = (cargo: string) => de(cargo).map((a) => a.id);
  const textos = (pt as unknown as Record<string, Record<string, string>>)['tutorial'];
  const cargos = ['DIRECAO', 'COORDENACAO', 'SECRETARIA', 'PROFESSOR'];

  it('mostra a cada cargo só o que ele usa', () => {
    expect(ids('PROFESSOR')).toEqual([
      'menu',
      'aula',
      'pessoas',
      'turmas',
      'frequencia',
      'notas',
      'planejamento',
      'escola',
      'documentos',
      'conta',
      'fim',
    ]);
    expect(ids('DIRECAO')).toContain('administracao');
    expect(ids('DIRECAO')).not.toContain('aula');
    expect(ids('SECRETARIA')).not.toContain('administracao');
  });
  it('não leva o professor a telas nem botões que ele não tem', () => {
    const paradas = de('PROFESSOR').flatMap((a) => a.paradas);
    expect(paradas.map((p) => p.rota)).not.toContain('/matriculas');
    expect(paradas.map((p) => p.rota)).not.toContain('/professores');
    expect(paradas.flatMap((p) => p.alvo).join()).not.toContain('/novo');
  });
  it('todo assunto e toda parada têm texto, e nenhum texto sobra', () => {
    const usados = new Set<string>();
    for (const cargo of cargos)
      for (const a of de(cargo))
        for (const chave of [a.id, ...a.paradas.map((p) => p.texto.split('.')[1])]) {
          expect(textos[chave], chave).toBeTruthy();
          usados.add(chave);
        }
    const sobra = Object.keys(textos).filter((k) => /_\d+$/.test(k) && !usados.has(k));
    expect(sobra).toEqual([]);
  });
});
