import pt from '../../../../public/i18n/pt-BR.json';
import { bancoInicial, permissoesDe } from '../../../mock/dados';
import { passosPara } from './passos';

describe('tutorial', () => {
  const b = bancoInicial();
  const de = (cargo: string) =>
    passosPara(
      permissoesDe(
        b,
        b.usuarios.find((u) => u.cargo === cargo)!,
      ),
    );
  const ids = (cargo: string) => de(cargo).map((p) => p.id);

  it('mostra a cada cargo só o que ele usa', () => {
    expect(ids('PROFESSOR')).toEqual([
      'bemvindo',
      'menu',
      'aula',
      'frequencia',
      'notas',
      'planejamento',
      'escola',
      'conta',
      'fim',
    ]);
    expect(ids('DIRECAO')).toContain('administracao');
    expect(ids('DIRECAO')).not.toContain('aula');
    expect(ids('SECRETARIA')).not.toContain('administracao');
  });
  it('todo passo e toda frase têm texto', () => {
    const textos = (pt as unknown as Record<string, Record<string, string>>)['tutorial'];
    for (const cargo of ['DIRECAO', 'COORDENACAO', 'SECRETARIA', 'PROFESSOR'])
      for (const p of de(cargo))
        for (const chave of [`tutorial.${p.id}`, ...p.frases])
          expect(textos[chave.split('.')[1]], chave).toBeTruthy();
  });
});
