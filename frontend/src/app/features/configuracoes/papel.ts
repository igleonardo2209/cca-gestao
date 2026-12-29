import { Mascara, mascarar } from '../../shared/formatos';
import { enderecoTexto } from '../../shared/modelos-pessoa';
import { Documentos, Instituicao, ItemPapel, ITENS_PAPEL, Papel } from './modelos';

/** Cabeçalho e rodapé de um documento, só com o que a escola escolheu e já preencheu. */
export function montarPapel(
  i: Instituicao,
  d: Documentos,
  tipo: 'boletins' | 'certificados',
): Papel {
  const m = (t: Mascara, v: string) => mascarar(t, v);
  const cep = i.endereco.cep && `CEP ${m('cep', i.endereco.cep)}`;
  const valores: Record<ItemPapel, string> = {
    razaoSocial: i.razaoSocial,
    cnpj: m('cnpj', i.cnpj),
    endereco: [enderecoTexto(i.endereco), cep].filter(Boolean).join(' · '),
    contato: [m('telefone', i.telefone), i.email].filter(Boolean).join(' · '),
    responsavel: [i.responsavel, i.cargoResponsavel].filter(Boolean).join(', '),
    informacoes: i.informacoes,
  };
  return {
    nome: i.nomeFantasia,
    logo: i.logo,
    cabecalho: d.cabecalho,
    rodape: d.rodape,
    linhas: ITENS_PAPEL.filter((x) => d[tipo].includes(x) && valores[x]).map((item) => ({
      item,
      valor: valores[item],
    })),
  };
}
