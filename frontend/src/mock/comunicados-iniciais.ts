import { hojeIso, somarDias } from '../app/shared/formatos';
import type { ComunicadoGravado } from './comunicados';

export function comunicadosIniciais(direcao: { id: number; nome: string }): ComunicadoGravado[] {
  const em = (dias: number) => somarDias(hojeIso(), dias);
  const comunicado = (
    id: number,
    dias: number,
    prioridade: ComunicadoGravado['prioridade'],
    titulo: string,
    conteudo: string,
  ): ComunicadoGravado => ({
    id,
    titulo,
    conteudo,
    publicacao: em(dias),
    prioridade,
    anexoIds: [],
    autorId: direcao.id,
    por: direcao.nome,
    edicao: null,
    leituras: [],
  });
  return [
    comunicado(
      1,
      -9,
      'NORMAL',
      'Uso da sala de recursos',
      'A sala de recursos está disponível de segunda a sexta.\nReserve com a secretaria até a véspera.',
    ),
    comunicado(
      2,
      -2,
      'IMPORTANTE',
      'Registro das aulas no mesmo dia',
      'Professores, registrem a presença e o conteúdo no dia da aula.\nIsso mantém a frequência e o andamento do livro corretos.',
    ),
    comunicado(
      3,
      0,
      'URGENTE',
      'Manutenção da energia amanhã cedo',
      'A energia será desligada amanhã, das 7h às 8h.\nDesliguem os equipamentos antes de sair hoje.',
    ),
    comunicado(
      4,
      6,
      'NORMAL',
      'Semana cultural',
      'Na próxima semana enviaremos a programação da semana cultural.',
    ),
  ];
}
