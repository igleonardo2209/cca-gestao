import { Notificacao, paraSino } from './modelos';

const n = (id: number, lida = false, texto = 'EVENTO') => ({ id, lida, texto }) as Notificacao;

describe('mensagens do sino', () => {
  it('traz as não lidas primeiro, com a urgente no começo, e completa com as lidas', () => {
    const itens = [n(5, true), n(4), n(3, true), n(2, false, 'COMUNICADO_URGENTE'), n(1)];
    expect(paraSino(itens).map((x) => x.id)).toEqual([2, 4, 1, 5, 3]);
    expect(paraSino(itens, 4).map((x) => x.id)).toEqual([2, 4, 1, 5]);
  });
  it('urgente já lida não passa na frente', () => {
    expect(paraSino([n(2), n(1, true, 'COMUNICADO_URGENTE')]).map((x) => x.id)).toEqual([2, 1]);
  });
});
