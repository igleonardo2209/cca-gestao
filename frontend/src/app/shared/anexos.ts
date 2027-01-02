import { Component, computed, inject, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiClose, mdiPaperclip } from '@mdi/js';
import { AvisosService } from '../core/avisos.service';
import { ErroApi } from '../core/erros';
import { PreferenciasService } from '../core/preferencias.service';
import { Anexo, AnexosService, EXTENSOES, MAX_ANEXOS, MAX_BYTES } from './anexos.service';
import { Icone } from './icone';

const recusa = (codigo: string) => new ErroApi({ status: 400, codigo });

/** Arquivos de um registro. Com `editavel`, também envia e retira; quem salva é o formulário. */
@Component({
  selector: 'cca-anexos',
  imports: [Icone, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t">
      <ul>
        @for (a of anexos(); track a.id) {
          <li>
            <button class="ir" type="button" [disabled]="ocupado()" (click)="baixar(a)">
              <cca-icone [desenho]="icones.clipe" />
              <span
                ><span class="so-leitor">{{ t('anexos.baixar') }}: </span>{{ a.nome }}
                <small class="suave">{{ tamanho(a) }}</small></span
              >
            </button>
            @if (editavel()) {
              <button
                mat-icon-button
                type="button"
                [attr.aria-label]="t('anexos.remover') + ': ' + a.nome"
                (click)="remover(a)"
              >
                <cca-icone [desenho]="icones.remover" />
              </button>
            }
          </li>
        }
      </ul>
      @if (editavel()) {
        <div>
          <button
            mat-stroked-button
            type="button"
            [disabled]="ocupado() || anexos().length >= maximo"
            (click)="arquivo.click()"
          >
            {{ t(ocupado() ? 'anexos.enviando' : 'anexos.adicionar') }}
          </button>
          <input
            #arquivo
            hidden
            type="file"
            multiple
            [accept]="aceitos()"
            [attr.aria-label]="t('anexos.adicionar')"
            (change)="enviar(arquivo)"
          />
          <p class="suave">{{ t(ajuda(), { n: maximo }) }}</p>
        </div>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    ul:empty {
      display: none;
    }
    li {
      display: flex;
      align-items: center;
      min-width: 0;
      max-width: 100%;
    }
    .ir {
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .ir > span {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    small {
      font-weight: 400;
      white-space: nowrap;
    }
  `,
})
export class Anexos {
  private readonly servico = inject(AnexosService);
  private readonly avisos = inject(AvisosService);
  private readonly preferencias = inject(PreferenciasService).atual;
  readonly anexos = model.required<Anexo[]>();
  readonly editavel = input(false);
  /** Só alguns dos tipos aceitos, quando o registro pede. */
  readonly extensoes = input(EXTENSOES);
  readonly ajuda = input('anexos.ajuda');

  protected readonly icones = { clipe: mdiPaperclip, remover: mdiClose };
  protected readonly maximo = MAX_ANEXOS;
  protected readonly aceitos = computed(() =>
    this.extensoes()
      .map((e) => `.${e}`)
      .join(','),
  );
  /** O formulário não deve ser salvo enquanto um arquivo sobe. */
  readonly ocupado = signal(false);

  protected tamanho(a: Anexo): string {
    const mb = a.tamanho >= 1024 * 1024;
    const n = a.tamanho / (mb ? 1024 * 1024 : 1024);
    return `${n.toLocaleString(this.preferencias().idioma, { maximumFractionDigits: mb ? 1 : 0 })} ${mb ? 'MB' : 'KB'}`;
  }
  protected remover(a: Anexo): void {
    this.anexos.update((l) => l.filter((x) => x.id !== a.id));
  }
  protected async baixar(a: Anexo): Promise<void> {
    await this.executar(() => this.servico.baixar(a));
  }
  protected async enviar(campo: HTMLInputElement): Promise<void> {
    const arquivos = [...(campo.files ?? [])];
    // Permite escolher de novo o mesmo arquivo.
    campo.value = '';
    await this.executar(async () => {
      for (const a of arquivos) {
        if (this.anexos().length >= MAX_ANEXOS) throw recusa('anexos_demais');
        const tipo = a.name.split('.').at(-1)!.toLowerCase();
        if (EXTENSOES.includes(tipo) && !this.extensoes().includes(tipo))
          throw recusa('copia_tipo');
        if (a.size > MAX_BYTES) throw recusa('arquivo_grande');
        const anexo = await this.servico.enviar(a);
        this.anexos.update((l) => [...l, anexo]);
      }
    });
  }
  private async executar(acao: () => Promise<void>): Promise<void> {
    this.ocupado.set(true);
    try {
      await acao();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
