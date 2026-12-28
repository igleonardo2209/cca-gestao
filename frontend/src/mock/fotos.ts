import { GrupoMural, Mural, PessoaMural } from '../app/features/mural/modelos';
import type { DonoFoto } from '../app/shared/fotos.service';
import type { Banco, UsuarioSimulado } from './dados';
import { permissoesDe } from './dados';
import { exigirValido, Falha } from './falha';
import { conferirImagem } from './lgpd';
import { alunosVisiveis, turmasVisiveis } from './turmas';

export interface FotoGravada {
  dono: DonoFoto;
  id: number;
  /** Muda a cada troca, para ninguém continuar vendo a antiga. */
  versao: number;
  /** Só na simulação: no sistema real, vai para o armazenamento em nuvem. */
  conteudo: string;
}
const MAX = 300_000;

export const fotoDe = (b: Banco, dono: DonoFoto, id: number): number =>
  b.fotos.find((f) => f.dono === dono && f.id === id)?.versao ?? 0;

function mural(b: Banco, u: UsuarioSimulado): Mural {
  const turmas = turmasVisiveis(b, u).filter((t) => t.situacao === 'ATIVA');
  const alunos = 'alunos:ver' in permissoesDe(b, u) ? alunosVisiveis(b, u) : [];
  return {
    turmas: turmas
      .map(({ id, nome, emoji }) => ({ id, nome, emoji }))
      .sort((x, y) => x.nome.localeCompare(y.nome)),
    pessoas: [
      ...b.equipe
        .filter((c) => c.ativo)
        .map((c): PessoaMural => ({
          dono: 'equipe',
          id: c.id,
          nome: c.nome,
          grupo: c.tipo === 'professores' ? 'PROFESSOR' : (c.cargo as GrupoMural),
          detalhe: c.tipo === 'professores' ? c.idiomas.join(', ') : c.setor,
          turmaIds: turmas.filter((t) => t.professorId === c.id).map((t) => t.id),
          foto: fotoDe(b, 'equipe', c.id),
        })),
      ...alunos
        .filter((a) => a.situacao === 'ATIVO')
        .map((a): PessoaMural => ({
          dono: 'alunos',
          id: a.id,
          nome: a.nome,
          grupo: 'ALUNO',
          detalhe: '',
          turmaIds: turmas
            .filter((t) => t.vinculos.some((v) => v.alunoId === a.id && !v.fim))
            .map((t) => t.id),
          foto: fotoDe(b, 'alunos', a.id),
        })),
    ].sort((x, y) => x.nome.localeCompare(y.nome)),
  };
}

export function rotasFotos(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  if (url === '/api/mural' && metodo === 'GET') {
    exigir('mural:ver');
    return mural(b, u);
  }
  const rota = /^\/api\/fotos\/(alunos|equipe)\/(\d+)$/.exec(url);
  if (!rota) return undefined;
  const dono = rota[1] as DonoFoto;
  const id = Number(rota[2]);
  const colaborador = dono === 'equipe' ? b.equipe.find((c) => c.id === id) : undefined;
  // O aluno segue o alcance do cargo. A equipe se vê entre si.
  if (dono === 'alunos') exigir('alunos:ver');
  const pessoa =
    colaborador ?? (dono === 'alunos' && alunosVisiveis(b, u).find((a) => a.id === id));
  if (!pessoa) throw new Falha(404, 'nao_encontrado');
  const atual = b.fotos.find((f) => f.dono === dono && f.id === id);
  if (metodo === 'GET') {
    if (!atual) throw new Falha(404, 'nao_encontrado');
    return atual.conteudo;
  }
  // Cada pessoa cuida da própria foto; a dos outros, quem edita o cadastro.
  if (!colaborador) exigir('alunos:editar');
  else if (id !== u.colaboradorId) exigir(`${colaborador.tipo}:editar`);
  const mover = (tipo: string) =>
    pessoa.movimentos.push({ tipo, dados: {}, em: new Date().toISOString(), por: u.nome });
  if (metodo === 'PUT') {
    if (dono === 'alunos') {
      if (b.alunos.find((a) => a.id === id)!.anonimizado) throw new Falha(409, 'anonimizado');
      conferirImagem(b, id);
    }
    const { imagem } = corpo as { imagem: string };
    exigirValido(
      typeof imagem === 'string' &&
        imagem.length <= MAX &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(imagem),
    );
    const versao = Math.max(Date.now(), (atual?.versao ?? 0) + 1);
    b.fotos = [...b.fotos.filter((f) => f !== atual), { dono, id, versao, conteudo: imagem }];
    mover('FOTO');
    return { foto: versao };
  }
  if (metodo === 'DELETE') {
    if (!atual) throw new Falha(404, 'nao_encontrado');
    b.fotos = b.fotos.filter((f) => f !== atual);
    mover('FOTO_REMOVIDA');
    return { foto: 0 };
  }
  return undefined;
}
