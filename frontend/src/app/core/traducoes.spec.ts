import en from '../../../public/i18n/en.json';
import es from '../../../public/i18n/es.json';
import pt from '../../../public/i18n/pt-BR.json';
import { MENU } from '../config/menu';

type Textos = Record<string, Record<string, string>>;
const chaves = (t: Textos) =>
  Object.entries(t)
    .flatMap(([g, v]) => Object.keys(v).map((k) => `${g}.${k}`))
    .sort();
const parametros = (t: Textos) =>
  Object.entries(t)
    .flatMap(([g, v]) =>
      Object.entries(v).map(([k, x]) => `${g}.${k}:${(x.match(/{{\w+}}/g) ?? []).sort()}`),
    )
    .sort();

describe('traduções', () => {
  it.each([
    ['en', en],
    ['es', es],
  ])('%s tem as mesmas chaves e parâmetros do português', (_nome, textos) => {
    expect(chaves(textos)).toEqual(chaves(pt));
    expect(parametros(textos)).toEqual(parametros(pt));
  });

  it('todo item do menu tem nome e, se pendente, explicação', () => {
    for (const i of MENU.flatMap((g) => g.itens)) {
      expect((pt.modulos as Record<string, string>)[i.id], i.id).toBeTruthy();
      if (!i.disponivel) expect((pt.pendente as Record<string, string>)[i.id], i.id).toBeTruthy();
    }
  });
});
