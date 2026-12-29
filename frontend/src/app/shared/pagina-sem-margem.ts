import { DOCUMENT } from '@angular/common';
import { effect, inject } from '@angular/core';

/**
 * Folha A4 sem margem, para a moldura chegar à borda. Só vale enquanto o componente está aberto.
 * Com `nome`, vale só para o que tem `page: nome`: um arquivo pode ter folhas em pé e deitadas.
 */
export function paginaSemMargem(deitada: () => boolean, nome: () => string = () => ''): void {
  const doc = inject(DOCUMENT);
  effect((limpar) => {
    const estilo = doc.createElement('style');
    const papel = deitada() ? 'A4 landscape' : 'A4 portrait';
    estilo.textContent = `@page ${nome()} { size: ${papel}; margin: 0; }`;
    doc.head.append(estilo);
    limpar(() => estilo.remove());
  });
}
