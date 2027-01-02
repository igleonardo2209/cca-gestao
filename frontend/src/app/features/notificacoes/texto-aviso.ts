import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import {
  mdiAccountAlert,
  mdiAccountSwitch,
  mdiBullhorn,
  mdiCalendarStar,
  mdiClipboardTextClock,
  mdiClockOutline,
  mdiFileDocumentEdit,
  mdiHeadset,
  mdiStamper,
} from '@mdi/js';
import { DataLocalPipe } from '../../shared/formatos';
import { Notificacao, TipoAviso } from './modelos';

export const ICONE_AVISO: Record<TipoAviso, string> = {
  COMUNICADO: mdiBullhorn,
  EVENTO: mdiCalendarStar,
  HORARIO: mdiClockOutline,
  SUBSTITUICAO: mdiAccountSwitch,
  ACADEMICO: mdiAccountAlert,
  PLANEJAMENTO: mdiClipboardTextClock,
  APROVACAO: mdiStamper,
  REGISTRO: mdiFileDocumentEdit,
  SOLICITACAO: mdiHeadset,
};

/** O aviso por extenso, com datas e termos no idioma da pessoa. */
@Pipe({ name: 'textoAviso', pure: false })
export class TextoAvisoPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);
  private readonly data = new DataLocalPipe();

  transform({ texto, dados }: Notificacao): string {
    const d = { ...dados };
    if (d['data']) d['data'] = this.data.transform(d['data']);
    if (d['ate']) d['ate'] = this.data.transform(d['ate']);
    if (d['cargo']) d['cargo'] = this.t.translate(`cargos.${d['cargo']}`);
    if (d['ausencia']) d['ausencia'] = this.t.translate(`ausencias.${d['ausencia']}`);
    if (d['solicitacao'])
      d['pedido'] = this.t.translate(`solicitacoes.titulo_${d['solicitacao']}`, d);
    if (d['motivos'])
      d['motivos'] = d['motivos']
        .split(',')
        .map((m) => this.t.translate<string>(`riscos.${m}`))
        .join(', ');
    return this.t.translate(`avisos.${texto}`, d);
  }
}
