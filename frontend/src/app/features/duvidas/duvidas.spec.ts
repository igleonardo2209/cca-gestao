import enAjuda from '../../../../public/ajuda/en.json';
import esAjuda from '../../../../public/ajuda/es.json';
import ptAjuda from '../../../../public/ajuda/pt-BR.json';
import enTelas from '../../../../public/i18n/en.json';
import esTelas from '../../../../public/i18n/es.json';
import ptTelas from '../../../../public/i18n/pt-BR.json';
import { MENU } from '../../config/menu';
import { CATALOGO } from '../usuarios/modelos';
import { GRUPOS, PERGUNTAS, perguntasPara } from './perguntas';
import { procurar } from './procurar';

const IDIOMAS = ['pt-BR', 'en', 'es'];
type Textos = Record<string, Record<string, string>>;
const ARQUIVOS: Record<string, Record<string, Textos>> = {
  ajuda: { 'pt-BR': ptAjuda, en: enAjuda, es: esAjuda },
  i18n: { 'pt-BR': ptTelas, en: enTelas, es: esTelas },
};
const ler = (pasta: string, idioma: string) => ARQUIVOS[pasta][idioma];
const chave = (passo: string) => (passo.startsWith('#') ? `duvidas.p_${passo.slice(1)}` : passo);
const valor = (textos: Textos, c: string) => {
  const [grupo, nome] = c.split('.');
  return textos[grupo]?.[nome];
};
const telas = ler('i18n', 'pt-BR');
const achar = (termo: string) =>
  procurar(PERGUNTAS, termo, (p) => ({
    ...ptAjuda[p.id as keyof typeof ptAjuda],
    caminho: p.caminho.map((c) => valor(telas, chave(c))!),
  })).map((p) => p.id);

describe('Dúvidas frequentes', () => {
  it.each(IDIOMAS)('tem pergunta, dica e palavras de todas em %s, e nenhuma sobrando', (idioma) => {
    const textos = ler('ajuda', idioma);
    expect(Object.keys(textos).sort()).toEqual(PERGUNTAS.map((p) => p.id).sort());
    for (const p of PERGUNTAS) {
      const { pergunta, dica, palavras } = textos[p.id];
      expect(pergunta && dica && palavras, p.id).toBeTruthy();
    }
  });

  it.each(IDIOMAS)('todo passo do caminho é um texto que existe nas telas em %s', (idioma) => {
    const textos = ler('i18n', idioma);
    for (const p of PERGUNTAS)
      for (const c of p.caminho) {
        expect(valor(textos, chave(c)), `${p.id}: ${c}`).toBeTruthy();
        expect(valor(textos, chave(c)), `${p.id}: ${c}`).not.toContain('{{');
      }
  });

  it('não repete perguntas e usa só permissões que existem', () => {
    expect(new Set(PERGUNTAS.map((p) => p.id)).size).toBe(PERGUNTAS.length);
    const catalogo = JSON.stringify(CATALOGO);
    for (const p of PERGUNTAS)
      if (p.permissao) expect(catalogo, p.id).toContain(p.permissao.split(':')[1]);
  });

  it('todo módulo do menu e todo assunto têm pelo menos uma dúvida', () => {
    for (const i of MENU.flatMap((g) => g.itens))
      expect(
        PERGUNTAS.some((p) => p.caminho[0] === `modulos.${i.id}`),
        i.id,
      ).toBe(true);
    for (const g of GRUPOS) expect(PERGUNTAS.some((p) => p.grupo === g)).toBe(true);
  });

  it('mostra só o que a pessoa pode fazer', () => {
    const ids = (permissoes: string[], cargo: 'PROFESSOR' | 'SECRETARIA') =>
      perguntasPara(Object.fromEntries(permissoes.map((p) => [p, 'TODOS'])), cargo).map(
        (p) => p.id,
      );
    expect(ids(['chamada:registrar'], 'PROFESSOR')).toContain('chamada');
    expect(ids(['chamada:registrar'], 'PROFESSOR')).not.toContain('novo_acesso');
    expect(ids(['solicitacoes:ver'], 'PROFESSOR')).not.toContain('atender');
    expect(ids(['solicitacoes:ver'], 'SECRETARIA')).toContain('atender');
    expect(ids([], 'PROFESSOR')).toContain('trocar_senha');
    // Professor pede a correção; quem aprova corrige direto.
    const coordenacao = ids(['chamada:registrar', 'chamada:aprovar'], 'SECRETARIA');
    expect(ids(['chamada:registrar'], 'PROFESSOR')).toContain('corrigir_chamada');
    expect(coordenacao).toContain('corrigir_direto');
    expect(coordenacao).not.toContain('corrigir_chamada');
  });

  it.each([
    ['como fazer chamada', 'chamada'],
    ['Como lançar notas', 'lancar_notas'],
    ['lancando nota', 'lancar_notas'],
    ['como registrar uma aula', 'registrar_aula'],
    ['esqueci a senha', 'senha_esquecida'],
    ['aluno mudou de turma', 'transferir'],
    ['imprimir prova', 'imprimir_prova'],
    ['gabarito', 'gabarito'],
    ['certificado', 'declaracao'],
    ['atestado', 'justificar'],
    ['trocar foto', 'minha_foto'],
    ['reposição', 'reposicao'],
    ['boletim', 'imprimir_boletim'],
    ['homework', 'tarefa'],
    ['feriado', 'evento'],
  ])('"%s" acha "%s" entre as primeiras', (termo, id) => {
    expect(achar(termo).slice(0, 3)).toContain(id);
  });

  it('sem nada parecido, não inventa; em branco, mostra tudo', () => {
    expect(achar('xyzwq')).toEqual([]);
    expect(achar('  ')).toHaveLength(PERGUNTAS.length);
  });
});
