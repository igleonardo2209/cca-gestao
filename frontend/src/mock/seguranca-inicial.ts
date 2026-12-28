import type { EventoAcesso } from '../app/features/seguranca/modelos';
import type { Banco } from './dados';

const MINUTO = 60_000;
/** Movimento de exemplo dos últimos dias. As pessoas são as contas de demonstração. */
export function segurancaInicial(): Pick<
  Banco,
  'sessaoId' | 'sessoes' | 'codigoPendente' | 'acessos' | 'alertas' | 'auditoria'
> {
  const ha = (min: number) => new Date(Date.now() - min * MINUTO).toISOString();
  const DIA = 1440;
  const acessos: [number, EventoAcesso, number | null, string][] = [
    [6 * DIA, 'CONTA_INEXISTENTE', null, 'Chrome · Windows'],
    [3 * DIA + 30, 'SENHA_ERRADA', 1, 'Safari · iPhone'],
    [3 * DIA + 29, 'ENTROU', 1, 'Safari · iPhone'],
    [2 * DIA + 500, 'EXPIROU', 1, 'Safari · iPhone'],
    [DIA + 60, 'ENTROU', 5, 'Chrome · Windows'],
    [DIA, 'SAIU', 5, 'Chrome · Windows'],
    [95, 'ENTROU', 5, 'Chrome · Windows'],
    [40, 'ENTROU', 1, 'Safari · iPhone'],
  ];
  return {
    sessaoId: null,
    codigoPendente: null,
    sessoes: [
      { id: 1, colaboradorId: 5, aparelho: 'Chrome · Windows', inicio: ha(95), ultimo: ha(12) },
      { id: 2, colaboradorId: 1, aparelho: 'Safari · iPhone', inicio: ha(40), ultimo: ha(25) },
    ],
    acessos: acessos.map(([min, evento, colaboradorId, aparelho], i) => ({
      id: i + 1,
      em: ha(min),
      evento,
      colaboradorId,
      aparelho,
    })),
    alertas: [
      {
        id: 1,
        em: ha(7 * DIA),
        tipo: 'BACKUP_FALHOU',
        dados: { data: new Date(Date.now() - 7 * DIA * MINUTO).toLocaleDateString('pt-BR') },
        rota: '/seguranca/backups',
        tratado: {
          por: 'Helena Prado',
          em: ha(6 * DIA),
          conclusao: 'Avisado o responsável técnico. O backup do dia seguinte funcionou.',
        },
      },
    ],
    auditoria: [],
  };
}
