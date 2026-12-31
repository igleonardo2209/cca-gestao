import { identificacao } from '../app/features/usuarios/modelos';
import { Anexo, EXTENSOES, MAX_BYTES } from '../app/shared/anexos.service';
import type { Banco, UsuarioSimulado } from './dados';
import { conteudoConfere } from './conteudo-arquivo';
import { Falha } from './falha';

export interface ArquivoGravado extends Anexo {
  /** `data:` URL. Só na simulação: no sistema real, vai para o armazenamento em nuvem. */
  conteudo: string;
  por: string;
  em: string;
}
const DIA = 86_400_000;
/** Tudo que pode ter anexo. */
const registros = (b: Banco): { anexoIds: number[] }[] => [
  ...b.eventos,
  ...b.comunicados,
  ...b.contratos,
];

export const anexosDe = (b: Banco, ids: number[]): Anexo[] =>
  b.arquivos
    .filter((a) => ids.includes(a.id))
    .map(({ id, nome, tamanho }) => ({ id, nome, tamanho }));

/** Só vale anexar o que a própria pessoa enviou ou o que o registro já tinha. */
export const podeAnexar = (b: Banco, id: number, antes: number[], u: UsuarioSimulado): boolean =>
  antes.includes(id) || b.arquivos.some((a) => a.id === id && a.por === identificacao(u));

export async function lerArquivo(
  arquivo: File,
): Promise<Omit<ArquivoGravado, 'id' | 'por' | 'em'>> {
  if (arquivo.size > MAX_BYTES) throw new Falha(400, 'arquivo_grande');
  const conteudo = await new Promise<string>((resolver, falhar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(leitor.result as string);
    leitor.onerror = () => falhar(new Falha(400, 'arquivo_ilegivel'));
    leitor.readAsDataURL(arquivo);
  });
  return { nome: arquivo.name.slice(-120), tamanho: arquivo.size, conteudo };
}

export function enviarArquivo(b: Banco, corpo: unknown, u: UsuarioSimulado): Anexo {
  const a = corpo as Omit<ArquivoGravado, 'id' | 'por' | 'em'>;
  if (!EXTENSOES.includes(a.nome.split('.').at(-1)!.toLowerCase()))
    throw new Falha(400, 'arquivo_tipo');
  if (!a.tamanho) throw new Falha(400, 'arquivo_ilegivel');
  if (!conteudoConfere(a.nome, a.conteudo)) throw new Falha(400, 'arquivo_conteudo');
  // Envios que nunca foram salvos em nenhum registro.
  const emUso = new Set(registros(b).flatMap((r) => r.anexoIds));
  const limite = new Date(Date.now() - DIA).toISOString();
  b.arquivos = b.arquivos.filter((x) => emUso.has(x.id) || x.em > limite);
  const id = Math.max(0, ...b.arquivos.map((x) => x.id), ...emUso) + 1;
  b.arquivos.push({ ...a, id, por: identificacao(u), em: new Date().toISOString() });
  return { id, nome: a.nome, tamanho: a.tamanho };
}

/** O arquivo abre para quem vê o registro dele; o ainda não salvo, só para quem enviou. */
export function abrirArquivo(
  b: Banco,
  id: number,
  u: UsuarioSimulado,
  visiveis: { anexoIds: number[] }[],
): string {
  const arquivo = b.arquivos.find((a) => a.id === id);
  const salvo = registros(b).some((r) => r.anexoIds.includes(id));
  const pode = salvo
    ? visiveis.some((r) => r.anexoIds.includes(id))
    : arquivo?.por === identificacao(u);
  if (!arquivo || !pode) throw new Falha(404, 'nao_encontrado');
  return arquivo.conteudo;
}
