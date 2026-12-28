import {
  mdiAccountGroup,
  mdiAccountTie,
  mdiBeach,
  mdiCalendarCheck,
  mdiCalendarStar,
  mdiClipboardClock,
  mdiFlag,
  mdiFlagCheckered,
  mdiPalette,
  mdiPartyPopper,
  mdiTrophy,
} from '@mdi/js';
import { TipoEvento } from './modelos';

export const ICONE_TIPO: Record<TipoEvento, string> = {
  INICIO_ANO: mdiFlag,
  FIM_ANO: mdiFlagCheckered,
  FERIADO: mdiCalendarStar,
  RECESSO: mdiBeach,
  THEMATIC: mdiPalette,
  COMEMORACAO: mdiPartyPopper,
  REUNIAO_PAIS: mdiAccountGroup,
  REUNIAO_PEDAGOGICA: mdiAccountTie,
  PRAZO: mdiClipboardClock,
  CHAMPIONS: mdiTrophy,
  OUTRO: mdiCalendarCheck,
};
