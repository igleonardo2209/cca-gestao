/** O motivo provável. Cada um tem, em `falhas.<causa>_...`, a explicação e o passo a passo. */
export const CAUSAS = [
  'TELA',
  'VERSAO_ANTIGA',
  'SERVIDOR',
  'BANCO',
  'DISCO',
  'ANTIVIRUS',
  'BACKUP',
  'SOBRECARGA',
] as const;
export type Causa = (typeof CAUSAS)[number];

export interface FalhaDoSistema {
  id: number;
  causa: Causa;
  /** A tela ou a operação, sem números. Vazio quando atinge o sistema todo. */
  onde: string;
  /** Para quem corrige: tipo do erro e posições no código. */
  detalhe: string;
  /** O número do último pedido, para achar no registro do servidor. */
  pedido: string | null;
  vezes: number;
  primeira: string;
  ultima: string;
  aberta: boolean;
  /** Quem está cuidando dela. */
  andamento: { por: string; em: string } | null;
  /** Já tinha sido resolvida e aconteceu de novo. */
  voltou: boolean;
  resolvida: { por: string; em: string; nota: string } | null;
}

/** O cartão do dashboard. */
export interface ResumoDasFalhas {
  /** Em aberto e sem ninguém cuidando. */
  incidentes: number;
  emAndamento: number;
  /** Nos meses do gráfico. */
  resolvidos: number;
  /** Os últimos doze, do mais antigo para o atual. `mes` é o primeiro dia dele. */
  meses: { mes: string; resolvidos: number }[];
}

/** Onde se resolve, quando é dentro do próprio sistema. */
export const ROTA_DA_SOLUCAO: Partial<Record<Causa, string>> = { BACKUP: '/seguranca/backups' };

/** O texto que se copia e manda para o suporte. Não tem nome de ninguém. */
export const paraSuporte = (f: FalhaDoSistema): string =>
  [
    `CCA #${f.id} ${f.causa}`,
    f.onde,
    `${f.vezes}x ${f.primeira} > ${f.ultima}`,
    f.pedido ?? '',
    f.detalhe,
  ]
    .filter(Boolean)
    .join('\n');
