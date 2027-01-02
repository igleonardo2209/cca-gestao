import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Coluna, Tabela } from './tabela';

@Component({
  imports: [Tabela],
  template: `<cca-tabela [colunas]="colunas" [linhas]="linhas()" titulo="Teste" />`,
})
class Pagina {
  colunas: Coluna<{ nome: string; n: number }>[] = [
    { id: 'nome', rotulo: 'nome', valor: (l) => l.nome },
    { id: 'n', rotulo: 'n', valor: (l) => l.n, numerica: true },
  ];
  linhas = signal([
    { nome: 'Érica', n: 10 },
    { nome: 'Bruno', n: 9 },
    { nome: 'Ana', n: 100 },
  ]);
}

describe('Tabela', () => {
  const montar = async () => {
    TestBed.configureTestingModule({
      imports: [
        Pagina,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    });
    const f = TestBed.createComponent(Pagina);
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    return {
      f,
      el,
      nomes: () =>
        [...el.querySelectorAll('tbody tr td:first-child span:last-child')].map((x) =>
          x.textContent!.trim(),
        ),
      buscar: async (v: string) => {
        const c = el.querySelector('input')!;
        c.value = v;
        c.dispatchEvent(new Event('input'));
        await f.whenStable();
      },
    };
  };

  it('busca sem acento e mostra estado vazio', async () => {
    const t = await montar();
    await t.buscar('erica');
    expect(t.nomes()).toEqual(['Érica']);
    await t.buscar('zzz');
    expect(t.el.querySelector('cca-estado')).toBeTruthy();
  });

  it('ordena números como números, nos dois sentidos, e informa por aria-sort', async () => {
    const t = await montar();
    const botao = t.el.querySelectorAll<HTMLButtonElement>('th button')[1];
    botao.click();
    await t.f.whenStable();
    expect(t.nomes()).toEqual(['Bruno', 'Érica', 'Ana']);
    botao.click();
    await t.f.whenStable();
    expect(t.nomes()).toEqual(['Ana', 'Érica', 'Bruno']);
    expect(botao.closest('th')!.getAttribute('aria-sort')).toBe('descending');
  });

  it('ordenar não altera a lista recebida', async () => {
    const t = await montar();
    t.el.querySelector<HTMLButtonElement>('th button')!.click();
    await t.f.whenStable();
    expect(t.f.componentInstance.linhas()[0].nome).toBe('Érica');
  });
});
