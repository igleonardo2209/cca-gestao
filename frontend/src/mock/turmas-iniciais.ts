import type { AlunoGravado, ColaboradorGravado } from './dados';
import { FECHAMENTO_VAZIO, type TurmaGravada } from './turmas';

/** Turmas de exemplo, coerentes com os livros e horários das pessoas fictícias. */
export function turmasIniciais(
  alunos: AlunoGravado[],
  equipe: ColaboradorGravado[],
): TurmaGravada[] {
  const ano = new Date().getFullYear();
  const em = (dias: number[], inicio: string, fim: string) =>
    dias.map((dia) => ({ dia, inicio, fim }));
  const turmas: TurmaGravada[] = [];
  const incluir = (
    emoji: string,
    nome: string,
    livroId: number,
    professor: string,
    capacidade: number,
    horarios: TurmaGravada['horarios'],
    ids: number[],
  ) => {
    const id = turmas.length + 1;
    turmas.push({
      id,
      codigo: `T${String(id).padStart(3, '0')}`,
      nome,
      idioma: livroId === 9 ? 'Espanhol' : 'Inglês',
      livroId,
      professorId: equipe.find((c) => c.nome === professor)!.id,
      ano,
      emoji,
      ciclo: 1,
      cicloInicio: `${ano}-01-01`,
      anteriores: [],
      capacidade,
      horarios,
      situacao: 'ATIVA',
      avaliacao: null,
      vinculos: ids.map((alunoId) => ({
        alunoId,
        inicio: alunos.find((a) => a.id === alunoId)!.entrada,
        fim: null,
        saida: null,
        desde: 1,
      })),
      substituicoes: [],
      fechamento: structuredClone(FECHAMENTO_VAZIO),
      movimentos: [
        { tipo: 'CADASTRO', dados: {}, em: `${ano}-02-01T12:00:00.000Z`, por: 'Lívia Rocha' },
      ],
    });
  };
  incluir('🦅', 'Intro Tarde', 1, 'Daniel Nunes', 5, em([1, 3], '14:00', '15:30'), [1, 7, 13, 19]);
  incluir('🦁', 'Interchange 1 Noite', 2, 'Daniel Nunes', 2, em([2, 4], '19:00', '20:30'), [2, 20]);
  incluir(
    '🐬',
    'Interchange 2 Tarde',
    3,
    'Daniel Nunes',
    10,
    em([1, 3], '16:00', '17:30'),
    [3, 9, 15],
  );
  incluir(
    '🦊',
    'Passages 1 Noite',
    5,
    'Caio Mendonça',
    8,
    em([2, 4], '19:00', '20:30'),
    [5, 11, 17],
  );
  incluir(
    '🌻',
    'Espacio Joven Manhã',
    9,
    'Renata Vilar',
    8,
    em([1, 3], '10:00', '11:30'),
    [1, 6, 12, 18],
  );
  incluir('🚀', 'Interchange 2 Noite', 3, 'Caio Mendonça', 10, em([1, 3], '18:00', '19:30'), []);
  // As outras ficam sem meta, para a demonstração mostrar os dois casos.
  turmas[0].metaPaginas = 4;
  turmas[2].metaPaginas = 5;
  turmas[3].metaPaginas = 4;
  return turmas;
}
