/** As mesmas cores dos gráficos: inglês em azul, espanhol em vermelho; outro idioma, em roxo. */
const TONS: Record<string, string> = { Inglês: 'azul', Espanhol: 'vermelho' };
/** Classe que acompanha `tom-idioma`. */
export const tomDoIdioma = (idioma: string): string => TONS[idioma] ?? '';
