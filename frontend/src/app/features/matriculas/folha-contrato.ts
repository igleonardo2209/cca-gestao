import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { ambiente } from '../../config/ambiente';
import { mascarar } from '../../shared/formatos';
import { ContratoAberto, cursoDe } from './modelos';
import { TextoContrato } from './texto-corrido';

const CIVIL = {
  SOLTEIRO: 'SOLTEIRO (A)',
  CASADO: 'CASADO (A)',
  DIVORCIADO: 'DIVORCIADO (A)',
  VIUVO: 'VIÚVO (A)',
  OUTRO: '',
};
const MESES =
  'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro'.split(
    ' ',
  );
const dataCurta = (d: string) => d.split('-').reverse().join('/');

/**
 * O contrato no modelo da escola, sempre em português. Tudo vem do que foi guardado na emissão.
 * O navegador divide as páginas; no papel cabe em duas folhas A4.
 */
@Component({
  selector: 'cca-folha-contrato',
  imports: [TextoContrato],
  templateUrl: './folha-contrato.html',
  styleUrl: './folha-contrato.scss',
})
export class FolhaContrato {
  readonly contrato = input.required<ContratoAberto>();
  protected readonly demonstracao = ambiente.demonstracao;
  protected readonly civil = CIVIL;
  protected readonly dataCurta = dataCurta;
  protected readonly mascarar = mascarar;
  protected readonly curso = computed(() => cursoDe(this.contrato().idioma));
  protected readonly fecho = computed(() => {
    const { data, empresa } = this.contrato();
    const [ano, mes, dia] = data.split('-');
    return `${empresa.cidade} ${dia} de ${MESES[Number(mes) - 1]} ${ano}`.trim();
  });

  constructor() {
    const doc = inject(DOCUMENT);
    const estilo = doc.createElement('style');
    estilo.textContent = '@page { size: A4 portrait; margin: 8mm 9mm; }';
    doc.head.append(estilo);
    inject(DestroyRef).onDestroy(() => estilo.remove());
  }
}
