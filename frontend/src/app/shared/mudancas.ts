import { Component, inject, input, Pipe, PipeTransform } from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Mudanca, RegistroMudanca } from '../features/usuarios/modelos';
import { DataLocalPipe } from './formatos';

/** Um lado da mudança por extenso: sim ou não, vazio, ou o valor que a escola escreveu. */
@Pipe({ name: 'valorMudanca', pure: false })
class ValorPipe implements PipeTransform {
  private readonly t = inject(TranslocoService);
  transform(v: Mudanca['de']): string {
    if (typeof v === 'boolean') return this.t.translate(v ? 'historico.sim' : 'historico.nao');
    if (v === null || v === '') return this.t.translate('historico.vazio');
    return String(v);
  }
}

/** Quem mudou o quê, e quando, do mais novo para o mais antigo. */
@Component({
  selector: 'cca-mudancas',
  imports: [DataLocalPipe, TranslocoDirective, ValorPipe],
  template: `
    <section class="cartao pilha" *transloco="let t">
      <h2>{{ t('historico.titulo') }}</h2>
      <ul class="linhas">
        @for (r of registros(); track $index) {
          <li>
            <span class="suave">{{ r.em | dataLocal }} · {{ r.por }}</span>
            <ul>
              @for (m of r.mudancas; track $index) {
                <li>
                  <strong
                    >{{ t(m.campo) }}{{ m.item ? ' · ' + t(m.item) : ''
                    }}{{ m.nome ? ' · ' + m.nome : '' }}:</strong
                  >
                  @if (m.trocado) {
                    {{ t('historico.trocado') }}
                  } @else {
                    {{
                      t('historico.de_para', {
                        de: (m.de | valorMudanca),
                        para: (m.para | valorMudanca),
                      })
                    }}
                  }
                </li>
              }
            </ul>
          </li>
        } @empty {
          <li class="suave">{{ t('historico.sem_mudancas') }}</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .linhas > li {
      padding: 10px 0;
    }
    ul ul {
      margin: 4px 0 0;
      padding-left: 20px;
    }
    ul ul li {
      border: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class Mudancas {
  readonly registros = input.required<RegistroMudanca[]>();
}
