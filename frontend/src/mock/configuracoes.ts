import {
  Configuracao,
  Documentos,
  Instituicao,
  ITENS_PAPEL,
  LIMITES_REGRAS,
  LIMITES_SEGURANCA,
  PaginaConfiguracao,
  Papel,
  Regras,
  Secao,
  SECOES,
  Seguranca,
} from '../app/features/configuracoes/modelos';
import { montarPapel } from '../app/features/configuracoes/papel';
import { IdiomaEnsino } from '../app/features/materiais/modelos';
import {
  CondicoesModelo,
  ConfiguracaoContrato,
  ModeloContrato,
} from '../app/features/matriculas/modelos';
import { desconhecidos, linhas, MAX_TEXTO } from '../app/features/matriculas/texto-contrato';
import { Mudanca } from '../app/features/usuarios/modelos';
import { reais } from '../app/shared/dinheiro';
import { cnpjValido, limparCnpj, soDigitos } from '../app/shared/formatos';
import { ENDERECO_VAZIO, enderecoTexto } from '../app/shared/modelos-pessoa';
import { Banco, UsuarioSimulado } from './dados';
import { conferirCondicoes } from './matriculas';
import { emailValido, exigirValido, Falha, semAcento } from './falha';
import { historicoDe, registrarMudanca } from './usuarios';

/** Cerca de 500 KB de imagem. */
const MAX_LOGO = 700_000;

const lista = <T>(v: readonly T[]) => new Set(v).size === v.length;

export const papelDe = (b: Banco, tipo: 'boletins' | 'certificados'): Papel =>
  montarPapel(b.configuracao.instituicao, b.configuracao.documentos, tipo);

function gravarInstituicao(b: Banco, e: Instituicao): Mudanca[] {
  const d: Instituicao = {
    nomeFantasia: e.nomeFantasia.trim(),
    razaoSocial: e.razaoSocial.trim(),
    cnpj: limparCnpj(e.cnpj),
    telefone: soDigitos(e.telefone),
    email: e.email.trim(),
    responsavel: e.responsavel.trim(),
    cargoResponsavel: e.cargoResponsavel.trim(),
    informacoes: e.informacoes.trim(),
    endereco: { ...ENDERECO_VAZIO, ...e.endereco, cep: soDigitos(e.endereco.cep) },
    logo: e.logo,
  };
  exigirValido(
    d.nomeFantasia &&
      (!d.cnpj || cnpjValido(d.cnpj)) &&
      (!d.telefone || [10, 11].includes(d.telefone.length)) &&
      (!d.endereco.cep || d.endereco.cep.length === 8) &&
      emailValido(d.email) &&
      d.informacoes.length <= 1000,
  );
  // SVG fica de fora: pode carregar código.
  if (
    d.logo !== null &&
    (d.logo.length > MAX_LOGO ||
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(d.logo))
  )
    throw new Falha(400, 'logo_invalida');
  const a = b.configuracao.instituicao;
  b.configuracao.instituicao = d;
  const { endereco: ea, logo: la, ...antes } = a;
  const { endereco: ed, logo: ld, ...depois } = d;
  return [
    ...(Object.keys(depois) as (keyof typeof depois)[]).map((c) => ({
      campo: `configuracoes.${c}`,
      de: antes[c],
      para: depois[c],
    })),
    { campo: 'configuracoes.endereco', de: enderecoTexto(ea), para: enderecoTexto(ed) },
    // A imagem não cabe no histórico: registra só que mudou.
    ...(la !== ld
      ? [{ campo: 'configuracoes.logo', trocado: true as const, de: null, para: '' }]
      : []),
  ];
}

function gravarDocumentos(b: Banco, e: Documentos): Mudanca[] {
  const itens = (['boletins', 'certificados'] as const).every(
    (t) => lista(e[t]) && e[t].every((i) => ITENS_PAPEL.includes(i)),
  );
  const d: Documentos = { ...e, cabecalho: e.cabecalho.trim(), rodape: e.rodape.trim() };
  exigirValido(itens && d.cabecalho.length <= 300 && d.rodape.length <= 300);
  const a = b.configuracao.documentos;
  b.configuracao.documentos = {
    cabecalho: d.cabecalho,
    rodape: d.rodape,
    boletins: d.boletins,
    certificados: d.certificados,
  };
  return [
    { campo: 'configuracoes.cabecalho', de: a.cabecalho, para: d.cabecalho },
    { campo: 'configuracoes.rodape', de: a.rodape, para: d.rodape },
    ...(['boletins', 'certificados'] as const).flatMap((t) =>
      ITENS_PAPEL.map((i) => ({
        campo: `configuracoes.${t}`,
        item: `configuracoes.${i}`,
        de: a[t].includes(i),
        para: d[t].includes(i),
      })),
    ),
  ];
}

function gravarNumeros<T extends Regras | Seguranca>(
  antes: T,
  enviado: T,
  limites: Record<keyof T, readonly [number, number]>,
): { valor: T; mudancas: Mudanca[] } {
  const campos = Object.keys(limites) as (keyof T & string)[];
  const valor = Object.fromEntries(campos.map((c) => [c, enviado[c]])) as unknown as T;
  exigirValido(
    campos.every((c) => {
      const n = valor[c] as number;
      return Number.isInteger(n) && n >= limites[c][0] && n <= limites[c][1];
    }),
  );
  return {
    valor,
    mudancas: campos.map((c) => ({
      campo: `configuracoes.${c}`,
      de: antes[c] as number,
      para: valor[c] as number,
    })),
  };
}

const idiomaEmUso = (b: Banco, nome: string) =>
  b.livros.some((l) => l.idioma === nome && l.disponivel) ||
  b.turmas.some((t) => t.idioma === nome && t.situacao === 'ATIVA');
const idiomaCitado = (b: Banco, nome: string) =>
  b.livros.some((l) => l.idioma === nome) ||
  b.turmas.some((t) => t.idioma === nome) ||
  b.equipe.some((c) => c.idiomas.includes(nome)) ||
  b.alunos.some((a) => a.percursos.some((p) => p.idioma === nome));
const nivelEmUso = (b: Banco, idioma: string, nivel: string) =>
  b.livros.some((l) => l.idioma === idioma && l.nivel === nivel) ||
  b.alunos.some((a) => a.nivelamentos.some((n) => n.idioma === idioma && n.nivel === nivel));

function gravarIdiomas(b: Banco, enviados: IdiomaEnsino[]): Mudanca[] {
  const novos = enviados.map((i) => ({
    nome: i.nome.trim(),
    niveis: i.niveis.map((n) => n.trim()),
    ativo: i.ativo,
  }));
  exigirValido(
    novos.length &&
      lista(novos.map((i) => semAcento(i.nome))) &&
      novos.every(
        (i) =>
          i.nome &&
          typeof i.ativo === 'boolean' &&
          i.niveis.length > 0 &&
          i.niveis.length <= 20 &&
          i.niveis.every((n) => n && n.length <= 20) &&
          lista(i.niveis.map(semAcento)),
      ),
  );
  const mudancas: Mudanca[] = [];
  for (const a of b.idiomas) {
    const n = novos.find((i) => i.nome === a.nome);
    if (!n && idiomaCitado(b, a.nome)) throw new Falha(409, 'idioma_em_uso', { nome: a.nome });
    if (n && a.ativo && !n.ativo && idiomaEmUso(b, a.nome))
      throw new Falha(409, 'idioma_em_uso', { nome: a.nome });
    const preso = n && a.niveis.find((x) => !n.niveis.includes(x) && nivelEmUso(b, a.nome, x));
    if (preso) throw new Falha(409, 'nivel_em_uso', { nome: a.nome, nivel: preso });
    if (!n) mudancas.push({ campo: 'configuracoes.idioma', nome: a.nome, de: true, para: false });
    else
      mudancas.push(
        { campo: 'configuracoes.idioma_ativo', nome: a.nome, de: a.ativo, para: n.ativo },
        {
          campo: 'configuracoes.niveis',
          nome: a.nome,
          de: a.niveis.join(', '),
          para: n.niveis.join(', '),
        },
      );
  }
  for (const n of novos.filter((i) => !b.idiomas.some((a) => a.nome === i.nome)))
    mudancas.push({
      campo: 'configuracoes.niveis',
      nome: n.nome,
      de: '',
      para: n.niveis.join(', '),
    });
  b.idiomas = novos;
  return mudancas;
}

function conferirModelo({ id }: ModeloContrato, enviados: ModeloContrato[]): ModeloContrato {
  const e = enviados.find((m) => m.id === id);
  exigirValido(e);
  const nome = e.nome.trim();
  const colecoes = e.colecoes.map((c) => c.trim()).filter(Boolean);
  exigirValido(nome && nome.length <= 80 && colecoes.every((c) => c.length <= 120));
  const {
    desconto: _d,
    material: _m,
    ...condicoes
  } = conferirCondicoes({
    ...e.condicoes,
    desconto: 0,
    material: 0,
  });
  return { id, nome, colecoes, condicoes };
}
function mudancasDoModelo(a: ModeloContrato, d: ModeloContrato): Mudanca[] {
  const texto = (c: CondicoesModelo, k: keyof CondicoesModelo) =>
    k === 'parcela' ? `R$ ${reais(c[k])}` : c[k];
  return [
    { campo: 'contrato.nome_modelo', de: a.nome, para: d.nome },
    {
      campo: 'contrato.colecoes',
      nome: d.nome,
      de: a.colecoes.join(', '),
      para: d.colecoes.join(', '),
    },
    ...(Object.keys(d.condicoes) as (keyof CondicoesModelo)[]).map((k) => ({
      campo: `contrato.${k}`,
      nome: d.nome,
      de: texto(a.condicoes, k),
      para: texto(d.condicoes, k),
    })),
  ];
}
function gravarContrato(b: Banco, e: ConfiguracaoContrato): Mudanca[] {
  const d: ConfiguracaoContrato = {
    empresa: e.empresa.trim(),
    quadro: e.quadro.trim(),
    texto: e.texto.trim(),
    descontoMaximo: e.descontoMaximo ?? null,
    // Os modelos são sempre os mesmos dois: muda o que está dentro deles.
    modelos: b.configuracao.contrato.modelos.map((m) => conferirModelo(m, e.modelos)),
  };
  // Uma coleção em dois modelos teria duas mensalidades.
  const colecoes = d.modelos.flatMap((m) => m.colecoes.map((c) => c.toLowerCase()));
  const limite = d.descontoMaximo;
  exigirValido(limite === null || (Number.isInteger(limite) && limite >= 0));
  exigirValido(
    d.empresa &&
      d.empresa.length <= 150 &&
      d.quadro.length <= 3000 &&
      d.texto.length <= MAX_TEXTO &&
      linhas(d.quadro).length &&
      linhas(d.texto).length &&
      new Set(colecoes).size === colecoes.length,
  );
  const errados = desconhecidos(`${d.quadro}\n${d.texto}`);
  if (errados.length) throw new Falha(400, 'campo_desconhecido', { campos: errados.join(', ') });
  const a = b.configuracao.contrato;
  b.configuracao.contrato = d;
  const trocou = (campo: 'quadro' | 'texto') =>
    a[campo] === d[campo]
      ? []
      : [{ campo: `contrato.${campo}`, trocado: true as const, de: null, para: '' }];
  return [
    { campo: 'contrato.empresa', de: a.empresa, para: d.empresa },
    ...trocou('quadro'),
    ...trocou('texto'),
    {
      campo: 'contrato.descontoMaximo',
      de: a.descontoMaximo == null ? '' : `R$ ${reais(a.descontoMaximo)}`,
      para: limite === null ? '' : `R$ ${reais(limite)}`,
    },
    ...a.modelos.flatMap((m, i) => mudancasDoModelo(m, d.modelos[i])),
  ];
}

function gravar(b: Banco, secao: Secao, corpo: unknown): Mudanca[] {
  switch (secao) {
    case 'instituicao':
      return gravarInstituicao(b, corpo as Instituicao);
    case 'documentos':
      return gravarDocumentos(b, corpo as Documentos);
    case 'contrato':
      return gravarContrato(b, corpo as ConfiguracaoContrato);
    case 'idiomas':
      return gravarIdiomas(b, corpo as IdiomaEnsino[]);
    case 'regras': {
      const r = gravarNumeros(b.parametros, corpo as Regras, LIMITES_REGRAS);
      b.parametros = r.valor;
      return r.mudancas;
    }
    case 'seguranca': {
      const r = gravarNumeros(b.configuracao.seguranca, corpo as Seguranca, LIMITES_SEGURANCA);
      b.configuracao.seguranca = r.valor;
      return r.mudancas;
    }
  }
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasConfiguracoes(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/configuracoes(?:\/(\w+))?$/.exec(url);
  if (!rota) return undefined;
  exigir('configuracoes:ver');
  const secao = rota[1] as Secao | undefined;
  if (secao) {
    if (!SECOES.includes(secao)) throw new Falha(404, 'nao_encontrado');
    if (metodo !== 'PUT') return undefined;
    registrarMudanca(
      b,
      secao,
      u,
      gravar(b, secao, corpo).filter((m) => m.de !== m.para),
    );
  } else if (metodo !== 'GET') return undefined;
  const atual: Configuracao = { ...b.configuracao, regras: b.parametros, idiomas: b.idiomas };
  return {
    ...atual,
    historico: Object.fromEntries(
      SECOES.map((s) => [s, historicoDe(b, s)]),
    ) as PaginaConfiguracao['historico'],
  } satisfies PaginaConfiguracao;
}
