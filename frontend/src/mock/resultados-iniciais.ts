import type { Livro } from '../app/features/materiais/modelos';
import type { ResultadoGravado } from './ano-letivo';
import type { AlunoGravado } from './dados';

/** Quem já passou do primeiro livro foi aprovado no anterior no fim do ano passado. */
export function resultadosIniciais(alunos: AlunoGravado[], livros: Livro[]): ResultadoGravado[] {
  const ano = new Date().getFullYear() - 1;
  return alunos.flatMap((a) =>
    a.percursos.flatMap((p) => {
      const anterior = livros.find((l) => l.proximoId === p.livroId);
      if (!anterior) return [];
      return [
        {
          alunoId: a.id,
          // A turma do ano passado é de antes do sistema.
          turmaId: 0,
          ciclo: 1,
          ano,
          idioma: p.idioma,
          livro: anterior.nome,
          nivel: anterior.nivel,
          professor: 'Daniel Nunes',
          media: 70 + ((a.id * 7) % 25),
          presencas: 60 + (a.id % 8),
          faltas: a.id % 6,
          justificadas: a.id % 3,
          resultado: 'APROVADO' as const,
          por: 'Helena Prado',
          em: `${ano}-12-10T15:00:00.000Z`,
        },
      ];
    }),
  );
}
