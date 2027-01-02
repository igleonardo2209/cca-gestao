import { juntar, posicionar, recorte } from './posicao';

const tela = { l: 1000, a: 800 };
const balao = { l: 340, a: 200 };

describe('posição do balão', () => {
  it('fica no meio quando não há o que destacar', () => {
    expect(posicionar(null, balao, tela)).toEqual({ alvo: null, x: 330, y: 300 });
  });
  it('prefere abaixo, depois acima, depois os lados', () => {
    expect(posicionar({ x: 100, y: 100, l: 80, a: 40 }, balao, tela)).toMatchObject({
      x: 100,
      y: 154,
    });
    expect(posicionar({ x: 100, y: 700, l: 80, a: 40 }, balao, tela).y).toBe(486);
    expect(posicionar({ x: 0, y: 0, l: 268, a: 800 }, balao, tela).x).toBe(282);
    expect(posicionar({ x: 700, y: 0, l: 300, a: 800 }, balao, tela).x).toBe(346);
  });
  it('nunca sai da tela', () => {
    const p = posicionar({ x: 950, y: 10, l: 40, a: 40 }, balao, tela);
    expect(p.x + balao.l).toBeLessThanOrEqual(tela.l - 12);
  });
  it('encurta o destaque grande para o balão não cobrir', () => {
    const p = posicionar({ x: 10, y: 80, l: 340, a: 560 }, { l: 336, a: 220 }, { l: 360, a: 640 });
    expect(p.alvo!.y + p.alvo!.a).toBeLessThan(p.y);
    expect(p.y + 220).toBeLessThanOrEqual(640);
  });
  it('junta vários itens em um destaque só, dentro da tela', () => {
    expect(
      juntar(
        [
          { x: 0, y: 10, l: 50, a: 50 },
          { x: 60, y: 10, l: 50, a: 50 },
        ],
        tela,
      ),
    ).toEqual({ x: 0, y: 4, l: 116, a: 62 });
    expect(juntar([], tela)).toBeNull();
  });
  it('recorta cada caixa aberta', () => {
    expect(recorte(tela, []).match(/M/g)).toHaveLength(1);
    expect(recorte(tela, [{ x: 1, y: 1, l: 40, a: 40 }]).match(/M/g)).toHaveLength(2);
  });
});
