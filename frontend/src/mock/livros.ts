import {
  Avaliacao,
  Criterio,
  criteriosNaProva,
  lacunas,
  Livro,
  LivroEnviado,
  MAX_PDF,
  MAX_PRIMEIRA,
  PdfDoLivro,
  provasDoLivro,
  ValorNaProva,
  CAMPO_PDF,
  PartePdf,
} from '../app/features/materiais/modelos';
import { MAX_PAGINAS } from '../app/features/andamento/modelos';
import { Banco } from './dados';
import { Falha } from './falha';

const valorValido = (c: ValorNaProva) =>
  (c.pontos === null || (c.pontos > 0 && c.pontos <= 100)) &&
  (c.minimo === null || (c.minimo > 0 && c.minimo <= (c.pontos ?? 100)));
const somar = (criterios: Criterio[]) =>
  criterios.reduce((s, c) => s + Math.round(c.pontos * 100), 0) / 100;

function validarLivro(b: Banco, l: LivroEnviado, id: number | null): void {
  const { criterios, mediaMinima, unidades, unidadesPorProva, porProva } = l.avaliacao;
  const provas = lacunas(unidades, unidadesPorProva);
  const idioma = b.idiomas.find((i) => i.nome === l.idioma);
  const nomes = criterios.map((c) => c.nome.trim().toLowerCase());
  const proximo = b.livros.find((x) => x.id === l.proximoId);
  const valido =
    l.nome.trim() &&
    l.colecao.trim() &&
    idioma &&
    (l.nivel === null || idioma.niveis.includes(l.nivel)) &&
    (l.proximoId === null || proximo?.idioma === l.idioma) &&
    (l.paginas == null ||
      (Number.isInteger(l.paginas) && l.paginas >= 1 && l.paginas <= MAX_PAGINAS)) &&
    mediaMinima > 0 &&
    mediaMinima <= 100 &&
    new Set(nomes).size === nomes.length &&
    (unidades === null || lacunas(unidades, unidadesPorProva ?? 1).length > 0) &&
    (unidadesPorProva === null ||
      lacunas(unidades ?? unidadesPorProva, unidadesPorProva).length > 0) &&
    criterios.every((c) => c.nome.trim()) &&
    criterios.filter((c) => c.tarefas).length <= 1 &&
    (porProva
      ? porProva.length === provas.length &&
        // Quem define os pontos do critério livre é o professor, na turma.
        porProva.every((p) =>
          criterios.every((c, i) => !c.livre || (p[i]?.pontos === null && p[i].minimo === null)),
        ) &&
        porProva.every((p) => p.length === criterios.length && p.every(valorValido))
      : criterios.every((c) => !c.livre && c.pontos && valorValido(c)));
  if (!valido) throw new Falha(400, 'dados_invalidos');

  const igual = (x: string) => x.trim().toLowerCase() === l.nome.trim().toLowerCase();
  if (b.livros.some((x) => x.id !== id && x.idioma === l.idioma && igual(x.nome)))
    throw new Falha(409, 'nome_repetido');
  for (
    let p = proximo, passos = 0;
    p && passos <= b.livros.length;
    p = b.livros.find((x) => x.id === p!.proximoId), passos++
  )
    if (p.id === id) throw new Falha(409, 'sequencia_circular');
  // Outros livros apontam para este: mudar o idioma quebraria a sequência deles.
  if (
    b.livros.some((x) => x.id !== id && x.proximoId === id && id !== null && x.idioma !== l.idioma)
  )
    throw new Falha(400, 'dados_invalidos');

  if (!l.ativar) return;
  if (!provas.length) throw new Falha(409, 'sem_unidades');
  if (porProva?.some((p) => p.some((c, i) => c.pontos === null && !criterios[i].livre)))
    throw new Falha(400, 'dados_invalidos');
  for (const i of provas.keys()) {
    const total = somar(criteriosNaProva({ ...l.avaliacao, versao: 0 }, i));
    // Com critério livre, precisa sobrar o que dividir.
    const fecha = criterios.some((c) => c.livre) ? total > 0 && total < 100 : total === 100;
    if (!fecha) throw new Falha(409, 'total_diferente_100', { total });
  }
}

function gravarLivro(b: Banco, enviado: LivroEnviado, atual: Livro | null): Livro {
  validarLivro(b, enviado, atual?.id ?? null);
  if (
    atual &&
    atual.idioma !== enviado.idioma &&
    (b.turmas.some((t) => t.livroId === atual.id) ||
      b.alunos.some((a) => a.percursos.some((p) => p.livroId === atual.id)))
  )
    throw new Falha(409, 'livro_em_uso');
  const { avaliacao, ativar, ...dados } = enviado;
  const nova: Avaliacao = {
    ...avaliacao,
    versao: (atual?.ativo?.versao ?? 0) + 1,
    criterios: avaliacao.criterios.map((c) => ({ ...c, nome: c.nome.trim() })),
  };
  const { ativo = null } = atual ?? {};
  const mudou = !ativo || JSON.stringify(resumo(nova)) !== JSON.stringify(resumo(ativo));
  const livro: Livro = {
    ...dados,
    nome: dados.nome.trim(),
    colecao: dados.colecao.trim(),
    id: atual?.id ?? Math.max(0, ...b.livros.map((l) => l.id)) + 1,
    pdf: atual?.pdf ?? null,
    provasPdf: atual?.provasPdf ?? {},
    gabaritosPdf: atual?.gabaritosPdf ?? {},
    ativo: ativar && mudou ? nova : ativo,
    rascunho: ativar || !mudou ? null : nova,
  };
  if (atual) b.livros[b.livros.indexOf(atual)] = livro;
  else b.livros.push(livro);
  // Turma aberta antes de o livro ter avaliação recebe a primeira que for ativada.
  for (const t of b.turmas)
    if (t.livroId === livro.id && t.situacao === 'ATIVA')
      t.avaliacao ??= structuredClone(livro.ativo);
  return livro;
}
const resumo = (a: Avaliacao) => [
  a.unidades,
  a.unidadesPorProva,
  a.mediaMinima,
  a.criterios.map((c) => [
    c.nome,
    !!c.tarefas,
    ...(a.porProva ? [!!c.livre] : [c.pontos, c.minimo]),
  ]),
  a.porProva?.map((p) => p.map((c) => [c.pontos, c.minimo])) ?? null,
];

/** O que se sabe do arquivo enviado antes de guardá-lo. */
export interface PdfEnviado {
  nome: string;
  tamanho: number;
  inicio: string;
}
function conferirPdf({ nome, tamanho, inicio }: PdfEnviado): PdfDoLivro {
  if (!nome.toLowerCase().endsWith('.pdf') || !inicio.includes('%PDF-'))
    throw new Falha(400, 'pdf_tipo');
  if (tamanho > MAX_PDF) throw new Falha(400, 'pdf_grande');
  return { nome: nome.slice(-120), tamanho, primeira: 1 };
}
/** O endereço de um PDF: o do livro ou, com a lacuna, o da prova ou do gabarito dela. */
export const ROTA_DO_PDF = /^\/api\/livros\/(\d+)\/(?:pdf|(provas|gabaritos)\/([\d-]+))$/;
function rotaDoPdf(
  livro: Livro,
  parte: PartePdf | undefined,
  lacuna: string,
  metodo: string,
  corpo: unknown,
  exigir: (p: string) => void,
) {
  const atual = parte ? livro[CAMPO_PDF[parte]]?.[lacuna] : livro.pdf;
  const trocar = (pdf: PdfDoLivro | null) => {
    if (!parte) livro.pdf = pdf;
    else {
      const { [lacuna]: _, ...outras } = livro[CAMPO_PDF[parte]] ?? {};
      livro[CAMPO_PDF[parte]] = pdf ? { ...outras, [lacuna]: pdf } : outras;
    }
    return pdf;
  };
  exigir(metodo === 'GET' ? 'gerador:ver' : 'materiais:pdf');
  if (metodo === 'PUT') {
    if (parte && !provasDoLivro(livro.ativo).includes(lacuna))
      throw new Falha(404, 'nao_encontrado');
    return trocar(conferirPdf(corpo as PdfEnviado));
  }
  if (!atual) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET') return livro.id;
  if (metodo === 'PATCH' && !parte) {
    const { primeira } = corpo as { primeira: number };
    if (!Number.isInteger(primeira) || primeira < 1 || primeira > MAX_PRIMEIRA)
      throw new Falha(400, 'dados_invalidos');
    return trocar({ ...atual, primeira });
  }
  if (metodo !== 'DELETE') return undefined;
  trocar(null);
  // Nulo seria lido como "esta chamada não é deste módulo" e viraria 404.
  return true;
}

/** Devolve `undefined` quando a chamada não é deste módulo. */
export function rotasLivros(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
): unknown {
  if (url === '/api/idiomas' && metodo === 'GET') return b.idiomas.filter((i) => i.ativo);
  if (url === '/api/livros') {
    exigir('materiais:ver');
    if (metodo === 'GET') return b.livros;
    exigir('materiais:editar');
    if (metodo === 'POST') return gravarLivro(b, corpo as LivroEnviado, null);
  }
  const pdf = ROTA_DO_PDF.exec(url);
  if (pdf) {
    const livro = b.livros.find((x) => x.id === Number(pdf[1]));
    if (!livro) throw new Falha(404, 'nao_encontrado');
    return rotaDoPdf(livro, pdf[2] as PartePdf | undefined, pdf[3], metodo, corpo, exigir);
  }
  const rota = /^\/api\/livros\/(\d+)(\/rascunho)?$/.exec(url);
  if (rota) {
    exigir('materiais:ver');
    const livro = b.livros.find((x) => x.id === Number(rota[1]));
    if (!livro) throw new Falha(404, 'nao_encontrado');
    if (metodo === 'GET' && !rota[2]) return livro;
    exigir('materiais:editar');
    if (metodo === 'PUT' && !rota[2]) return gravarLivro(b, corpo as LivroEnviado, livro);
    if (metodo === 'DELETE' && rota[2]) {
      livro.rascunho = null;
      return livro;
    }
  }
  return undefined;
}
