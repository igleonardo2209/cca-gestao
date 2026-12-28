import { Component, computed, inject, input, Pipe, PipeTransform } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { DataLocalPipe } from './formatos';
import { Movimento } from './modelos-pessoa';

/** O que preenche o texto de `movimentos.<tipo>`, com datas, cargos e conflitos por extenso. */
@Pipe({ name: 'movimento', pure: false })
export class MovimentoPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);
  private readonly data = new DataLocalPipe();

  transform(m: Movimento): Record<string, string> {
    const { cargo, conflito, data } = m.dados;
    if (data) return { data: this.data.transform(data) };
    if (cargo) return { cargo: this.t.translate(`cargos.${cargo}`) };
    if (conflito) return { conflito: this.t.translate(`conflitos.curto_${conflito}`) };
    return m.dados;
  }
}

/** Movimentos do cadastro, do mais novo para o mais antigo. */
@Component({
  selector: 'cca-linha-do-tempo',
  imports: [DataLocalPipe, MovimentoPipe, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>{{ t('pessoas.historico') }}</h2>
      <ol>
        @for (m of ordem(); track $index) {
          <li>
            <strong>{{ t('movimentos.' + m.tipo, m | movimento) }}</strong>
            <span class="suave">{{ m.em | dataLocal }} · {{ m.por }}</span>
          </li>
        }
      </ol>
    </section>
  `,
  styles: `
    ol {
      margin: 0;
      padding: 0 0 0 20px;
      list-style: none;
      border-left: 2px solid var(--linha);
      display: grid;
      gap: 16px;
    }
    li {
      position: relative;
      display: grid;
    }
    li::before {
      content: '';
      position: absolute;
      left: -26px;
      top: 7px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--primaria);
    }
  `,
})
export class LinhaDoTempo {
  readonly movimentos = input.required<Movimento[]>();
  protected readonly ordem = computed(() => [...this.movimentos()].reverse());
}
