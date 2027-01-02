import { Anotacoes, MAX_ANOTACAO } from '../app/features/alunos/anotacoes-modelos';
import { proximoId } from './acessos';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { alunosVisiveis } from './turmas';

export interface AnotacaoGravada {
  id: number;
  alunoId: number;
  /** Colaborador que escreveu. */
  autorId: number;
  texto: string;
  em: string;
  editadaEm: string | null;
}

/** Só quem escreveu e o administrador alteram o texto; excluir, também quem escreve sobre todos os alunos. */
function listar(b: Banco, alunoId: number, u: UsuarioSimulado): Anotacoes {
  const alcance = permissoesDe(b, u)['anotacoes:escrever'];
  const podeEscrever = !!alcance && !b.alunos.find((a) => a.id === alunoId)!.anonimizado;
  return {
    podeEscrever,
    lista: b.anotacoes
      .filter((x) => x.alunoId === alunoId)
      .map(({ alunoId: _a, autorId, ...x }) => ({
        ...x,
        por: b.equipe.find((c) => c.id === autorId)!.nome,
        podeEditar: podeEscrever && (autorId === u.colaboradorId || u.cargo === 'ADMINISTRADOR'),
        podeExcluir: podeEscrever && (autorId === u.colaboradorId || alcance === 'TODOS'),
      }))
      .sort((x, y) => y.em.localeCompare(x.em) || y.id - x.id),
  };
}

export function rotasAnotacoes(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/alunos\/(\d+)\/anotacoes(?:\/(\d+))?$/.exec(url);
  if (!rota) return undefined;
  exigir('alunos:ver');
  exigir('anotacoes:ver');
  const aluno = alunosVisiveis(b, u).find((a) => a.id === Number(rota[1]));
  if (!aluno) throw new Falha(404, 'nao_encontrado');
  if (metodo === 'GET' && !rota[2]) return listar(b, aluno.id, u);

  exigir('anotacoes:escrever');
  if (aluno.anonimizado) throw new Falha(409, 'anonimizado');
  const texto = () => {
    const v = String((corpo as { texto?: string }).texto ?? '').trim();
    exigirValido(v && v.length <= MAX_ANOTACAO);
    return v;
  };
  const agora = new Date().toISOString();
  if (metodo === 'POST' && !rota[2]) {
    b.anotacoes.push({
      id: proximoId(b.anotacoes),
      alunoId: aluno.id,
      autorId: u.colaboradorId,
      texto: texto(),
      em: agora,
      editadaEm: null,
    });
    return listar(b, aluno.id, u);
  }
  const alvo = b.anotacoes.find((x) => x.id === Number(rota[2]) && x.alunoId === aluno.id);
  if (!alvo) throw new Falha(404, 'nao_encontrado');
  const pode = listar(b, aluno.id, u).lista.find((x) => x.id === alvo.id)!;
  if (metodo === 'PUT') {
    if (!pode.podeEditar) throw new Falha(403, 'sem_permissao');
    Object.assign(alvo, { texto: texto(), editadaEm: agora });
  } else if (metodo === 'DELETE') {
    if (!pode.podeExcluir) throw new Falha(403, 'sem_permissao');
    b.anotacoes = b.anotacoes.filter((x) => x !== alvo);
  } else return undefined;
  return listar(b, aluno.id, u);
}
