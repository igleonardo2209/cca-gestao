import { criteriosNaProva } from '../app/features/materiais/modelos';
import { somarDias } from '../app/shared/formatos';
import { arredondar } from './calculo-notas';
import type { Banco } from './dados';
import { provasDe } from './regras-turma';
import { FECHAMENTO_VAZIO, type TurmaGravada } from './turmas';

const ALUNOS = [2, 8, 20];
type Partes = Pick<
  Banco,
  'turmas' | 'livros' | 'equipe' | 'avaliacoes' | 'notas' | 'aulas' | 'resultados'
>;

/**
 * Turma de exemplo que terminou o Interchange Intro no ano passado, com todas as notas e chamadas.
 * Com ela, a demonstração tem alunos com mais de um boletim no histórico.
 */
export function turmaConcluida(b: Partes): void {
  const livro = b.livros.find((l) => l.nome === 'Interchange Intro');
  const professor = b.equipe.find((c) => c.nome === 'Caio Mendonça');
  const resultados = b.resultados.filter(
    (r) => r.turmaId === 0 && r.livro === livro?.nome && ALUNOS.includes(r.alunoId),
  );
  if (!livro?.ativo || !professor || !resultados.length) return;
  if (b.turmas.some((t) => t.nome === 'Islândia')) return;

  const { ano } = resultados[0];
  const id = Math.max(0, ...b.turmas.map((t) => t.id)) + 1;
  const passo = (dia: string) => ({ por: 'Helena Prado', em: `${ano}-12-${dia}T15:00:00.000Z` });
  const t: TurmaGravada = {
    id,
    codigo: `T${String(id).padStart(3, '0')}`,
    nome: 'Islândia',
    emoji: '🇮🇸',
    idioma: 'Inglês',
    livroId: livro.id,
    professorId: professor.id,
    ano,
    ciclo: 1,
    cicloInicio: `${ano}-02-01`,
    anteriores: [],
    capacidade: 8,
    horarios: [{ dia: 5, inicio: '19:00', fim: '20:30' }],
    situacao: 'ENCERRADA',
    avaliacao: structuredClone(livro.ativo),
    vinculos: resultados.map(({ alunoId }) => ({
      alunoId,
      inicio: `${ano}-02-01`,
      fim: `${ano}-12-10`,
      saida: 'ENCERRAMENTO',
      desde: 1,
    })),
    substituicoes: [],
    fechamento: {
      ...structuredClone(FECHAMENTO_VAZIO),
      finalizada: passo('08'),
      revisada: passo('09'),
      confirmada: passo('10'),
    },
    movimentos: [
      { tipo: 'CADASTRO', dados: {}, em: `${ano}-02-01T12:00:00.000Z`, por: 'Lívia Rocha' },
    ],
  };
  b.turmas.push(t);

  let avaliacaoId = Math.max(0, ...b.avaliacoes.map((a) => a.id));
  const totais = new Map<number, number[]>(resultados.map((r) => [r.alunoId, []]));
  provasDe(t).forEach((prova, n) => {
    const data = somarDias(`${ano}-03-05`, n * 35);
    const soma = new Map<number, number>();
    criteriosNaProva(t.avaliacao!, n).forEach((c, i) => {
      avaliacaoId++;
      b.avaliacoes.push({
        id: avaliacaoId,
        turmaId: id,
        ciclo: 1,
        prova,
        criterio: c.nome,
        nome: c.nome,
        descricao: '',
        data,
        maximo: c.pontos,
        peso: 1,
        professorId: professor.id,
      });
      for (const { alunoId } of resultados) {
        const valor =
          Math.round(c.pontos * (0.74 + ((alunoId + n * 3 + i * 5) % 7) * 0.04) * 2) / 2;
        b.notas.push({ avaliacaoId, alunoId, tentativas: [{ valor, data }] });
        soma.set(alunoId, (soma.get(alunoId) ?? 0) + valor);
      }
    });
    for (const [alunoId, total] of soma) totais.get(alunoId)!.push(total);
  });

  const chamadas = Array.from({ length: 40 }, (_, n) => ({
    data: somarDias(`${ano}-02-06`, n * 7),
    n,
  }));
  const faltou = (alunoId: number, n: number) => (alunoId + n) % 13 === 0;
  for (const { data, n } of chamadas)
    b.aulas.push({
      turmaId: id,
      ciclo: 1,
      data,
      presencas: resultados.map(({ alunoId }) => ({
        alunoId,
        situacao: faltou(alunoId, n) ? 'AUSENTE' : 'PRESENTE',
        justificativa: '',
      })),
      conteudo: `Unidade ${Math.floor((n * 16) / 40) + 1}: vocabulário e conversação`,
      atividades: '',
      observacao: '',
      paginas: null,
      tarefa: '',
      tarefaPaginas: null,
      tarefaUnidade: null,
      entregas: [],
      por: professor.nome,
      em: `${data}T23:30:00.000Z`,
    });

  // O resultado guardado diz o mesmo que o boletim.
  for (const r of resultados) {
    const notas = totais.get(r.alunoId)!;
    const faltas = chamadas.filter(({ n }) => faltou(r.alunoId, n)).length;
    Object.assign(r, {
      turmaId: id,
      professor: professor.nome,
      media: arredondar(notas.reduce((s, v) => s + v, 0) / notas.length),
      presencas: chamadas.length - faltas,
      faltas,
      justificadas: 0,
    });
  }
}
