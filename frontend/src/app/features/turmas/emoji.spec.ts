import { buscarEmojis, EmojiGravado, prepararEmojis } from './emoji';

const gravados: EmojiGravado[] = [
  { g: 9, e: '🏁', n: 'bandeira quadriculada', b: 'corrida' },
  { g: 9, e: '🇿🇦', n: 'bandeira: África do Sul', b: 'ZA bandeira' },
  { g: 9, e: '🇧🇷', n: 'bandeira: Brasil', b: 'BR bandeira' },
  { g: 9, e: '🇨🇫', n: 'bandeira: República Centro-Africana', b: 'CF bandeira' },
  { g: 1, e: '👋', n: 'mão acenando', b: 'oi tchau', t: ['👋🏻', '👋🏼', '👋🏽', '👋🏾', '👋🏿'] },
  { g: 5, e: '🚀', n: 'foguete', b: 'espaço estrela', v: 13 },
  { g: 5, e: '⭐', n: 'estrela', b: 'favorito' },
  { g: 0, e: '🫩', n: 'rosto cansado', b: 'sono', v: 16 },
];
const lista = prepararEmojis(gravados, 'pt-BR', (e) => e !== '🫩');
const achar = (texto: string) => buscarEmojis(lista, texto).map((x) => x.e);

describe('escolha de emoji', () => {
  it('deixa de fora só o recente que o aparelho não desenha, e põe os países em ordem', () => {
    expect(lista.map((x) => x.e)).toEqual(['🇿🇦', '🇧🇷', '🇨🇫', '🏁', '👋', '🚀', '⭐']);
    expect(lista[4].tons).toHaveLength(5);
  });
  it('busca sem acento, por partes, e o nome vem antes do assunto', () => {
    expect(achar('brasil')).toEqual(['🇧🇷']);
    expect(achar('republica africana')).toEqual(['🇨🇫']);
    expect(achar('MAO')).toEqual(['👋']);
    expect(achar('estrela')).toEqual(['⭐', '🚀']);
    expect(achar('xyz')).toEqual([]);
  });
  it('aceita um emoji colado, mesmo fora da lista', () => {
    expect(achar(' 🚀 ')).toEqual(['🚀']);
    expect(achar('👩🏻‍🤝‍👩🏿')).toEqual(['👩🏻‍🤝‍👩🏿']);
  });
});
