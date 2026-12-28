import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { DataLocalPipe } from '../../shared/formatos';
import { ValorAuditado } from './modelos';

/** Onde procurar o nome de um código como ATIVO ou DIRECAO. */
const GRUPOS = [
  'cargos',
  'usuarios',
  'alunos',
  'frequencia',
  'planejamento',
  'turmas',
  'anoLetivo',
];

/** Um valor da auditoria por extenso, no idioma da pessoa. */
@Pipe({ name: 'valorAuditado', pure: false })
export class ValorAuditadoPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);
  private readonly data = new DataLocalPipe();

  transform(v: ValorAuditado): string {
    if (typeof v === 'boolean') return this.t.translate(v ? 'historico.sim' : 'historico.nao');
    if (v === null || v === '') return this.t.translate('historico.vazio');
    if (typeof v === 'number') return String(v);
    if (/^\d{4}-\d\d-\d\d(T.*Z)?$/.test(v)) return this.data.transform(v);
    return v
      .split(', ')
      .map((parte) => this.codigo(parte))
      .join(', ');
  }

  private codigo(v: string): string {
    const textos = this.t.getTranslation(this.t.getActiveLang()) as Record<string, string>;
    const de = (chave: string) => textos[chave];
    if (/^[a-z]+:[a-z]+$/.test(v)) return de(`permissoes.${v}`) ?? v;
    // "CCA0002: AUSENTE"
    return v.replace(/[A-Z][A-Z_]{2,}$/, (c) => {
      const achado = GRUPOS.map((g) => de(`${g}.${c}`)).find(Boolean);
      return achado ?? c.charAt(0) + c.slice(1).toLowerCase().replaceAll('_', ' ');
    });
  }
}
