export const TIPOS_AVISO = [
  'COMUNICADO',
  'EVENTO',
  'HORARIO',
  'SUBSTITUICAO',
  'ACADEMICO',
  'PLANEJAMENTO',
  'APROVACAO',
  'REGISTRO',
] as const;
export type TipoAviso = (typeof TIPOS_AVISO)[number];
/** Comunicado é para toda a equipe: não dá para desligar. */
export const TIPOS_OPCIONAIS: TipoAviso[] = TIPOS_AVISO.filter((t) => t !== 'COMUNICADO');

export interface Notificacao {
  id: number;
  tipo: TipoAviso;
  /** O texto vem de `avisos.<texto>`, no idioma da pessoa. */
  texto: string;
  dados: Record<string, string>;
  /** Endereço no sistema; `null` quando não há o que abrir. */
  rota: string | null;
  em: string;
  lida: boolean;
}
/** Comunicado urgente vai para o começo do sino, para não se perder entre os outros. */
export const urgente = (n: Notificacao): boolean => n.texto === 'COMUNICADO_URGENTE';
/** No sino: as não lidas, com as urgentes antes, e as últimas já lidas no espaço que sobrar. */
export function paraSino(itens: Notificacao[], max = 6): Notificacao[] {
  const peso = (n: Notificacao) => (n.lida ? 0 : urgente(n) ? 2 : 1);
  return [...itens].sort((x, y) => peso(y) - peso(x)).slice(0, max);
}
/** Da mais nova para a mais antiga. */
export interface Central {
  naoLidas: number;
  itens: Notificacao[];
  desligados: TipoAviso[];
}
