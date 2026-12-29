import { DOCUMENT } from '@angular/common';
import { effect, inject } from '@angular/core';

/** Folha A4 sem margem, para a moldura chegar à borda. Só vale enquanto o componente está aberto. */
export function paginaSemMargem(deitada: () => boolean): void {
  const doc = inject(DOCUMENT);
  effect((limpar) => {
    const estilo = doc.createElement('style');
    const papel = deitada() ? 'A4 landscape' : 'A4 portrait';
    estilo.textContent = `@page { size: ${papel}; margin: 0; }`;
    doc.head.append(estilo);
    limpar(() => estilo.remove());
  });
}
