import { Component, inject, resource, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { paraErroApi } from '../../core/erros';
import { Etiqueta } from '../../shared/etiqueta';
import { Qr } from '../../shared/qr';
import { ListaSessoes } from '../seguranca/lista-sessoes';
import { ChaveDoisFatores, SessaoAberta } from '../seguranca/modelos';
import { SegurancaService } from '../seguranca/seguranca.service';

/** Verificação em duas etapas e aparelhos conectados da própria pessoa. */
@Component({
  selector: 'cca-seguranca-conta',
  imports: [
    Etiqueta,
    ListaSessoes,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    Qr,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (dados.hasValue()) {
        @let d = dados.value();
        <section class="cartao pilha">
          <h2>
            {{ t('conta.dois_fatores') }}
            <cca-etiqueta [tom]="d.doisFatores ? 'sucesso' : 'neutro'">{{
              t(d.doisFatores ? 'conta.dois_ligada' : 'conta.dois_desligada')
            }}</cca-etiqueta>
          </h2>
          <p>{{ t('conta.dois_texto') }}</p>
          @if (d.doisFatores && !reservas()) {
            <p class="suave">{{ t('conta.dois_reservas', { n: d.reservas }) }}</p>
          }
          @if (erro()) {
            <p class="erro" role="alert">{{ t('erros.' + erro()) }}</p>
          }
          @if (reservas(); as r) {
            <h3>{{ t('conta.dois_guarde') }}</h3>
            <p>{{ t('conta.dois_guarde_texto') }}</p>
            <ul class="reservas">
              @for (c of r; track c) {
                <li>
                  <code>{{ c.slice(0, 4) }}-{{ c.slice(4) }}</code>
                </li>
              }
            </ul>
            <div>
              <button mat-flat-button type="button" (click)="reservas.set(null)">
                {{ t('conta.dois_guardei') }}
              </button>
            </div>
          } @else if (chave(); as c) {
            <p>{{ t('conta.dois_passo1') }}</p>
            <p>{{ t('conta.dois_passo2') }}</p>
            <cca-qr [texto]="c.uri" [descricao]="t('conta.dois_qr')" />
            <p>
              {{ t('conta.dois_chave') }}: <code>{{ c.segredo.match(quatro)!.join(' ') }}</code>
            </p>
            <form class="pilha" (submit)="$event.preventDefault(); confirmar()">
              <p>{{ t('conta.dois_passo3') }}</p>
              <mat-form-field appearance="outline">
                <mat-label>{{ t('conta.dois_codigo') }}</mat-label>
                <input
                  matInput
                  id="codigo-novo"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="7"
                  [formControl]="campo"
                />
                <mat-error>{{ t('login.codigo_vazio') }}</mat-error>
              </mat-form-field>
              <div class="acoes">
                <button mat-flat-button [disabled]="ocupado()">
                  {{ t('conta.dois_confirmar') }}
                </button>
                <button mat-stroked-button type="button" (click)="desistir()">
                  {{ t('acoes.cancelar') }}
                </button>
              </div>
            </form>
          } @else if (pedindoSenha()) {
            <form class="pilha" (submit)="$event.preventDefault(); comSenha(d.doisFatores)">
              <mat-form-field appearance="outline">
                <mat-label>{{ t('conta.dois_confirme') }}</mat-label>
                <input
                  matInput
                  id="senha-dois"
                  type="password"
                  autocomplete="current-password"
                  [formControl]="campo"
                />
                <mat-error>{{ t('conta.informe_atual') }}</mat-error>
              </mat-form-field>
              <div class="acoes">
                <button mat-flat-button [disabled]="ocupado()">
                  {{ t(d.doisFatores ? 'conta.dois_desligar' : 'conta.dois_continuar') }}
                </button>
                <button mat-stroked-button type="button" (click)="desistir()">
                  {{ t('acoes.cancelar') }}
                </button>
              </div>
            </form>
          } @else {
            <div>
              <button mat-stroked-button type="button" (click)="pedirSenha()">
                {{ t(d.doisFatores ? 'conta.dois_desligar' : 'conta.dois_ligar') }}
              </button>
            </div>
          }
        </section>

        <section class="cartao pilha">
          <h2>{{ t('conta.aparelhos') }}</h2>
          <p class="suave">{{ t('conta.aparelhos_texto') }}</p>
          <cca-lista-sessoes
            [sessoes]="d.sessoes"
            [ocupado]="ocupado()"
            (encerrar)="encerrar($event)"
          />
          @if (d.sessoes.length > 2) {
            <div>
              <button
                mat-stroked-button
                type="button"
                [disabled]="ocupado()"
                (click)="encerrar(null)"
              >
                {{ t('seguranca.encerrar_outras') }}
              </button>
            </div>
          }
        </section>
      }
    </ng-container>
  `,
  styles: `
    :host {
      display: contents;
    }
    h2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
    }
    form {
      max-width: 440px;
    }
    .erro {
      font-weight: 600;
    }
    code {
      font-size: 1.125rem;
      font-weight: 700;
      overflow-wrap: anywhere;
      user-select: all;
    }
    .reservas {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
      gap: 8px;
      max-width: 600px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `,
})
export class SegurancaConta {
  private readonly servico = inject(SegurancaService);
  private readonly avisos = inject(AvisosService);
  protected readonly quatro = /.{1,4}/g;
  protected readonly dados = resource({ loader: () => this.servico.conta() });
  protected readonly ocupado = signal(false);
  protected readonly erro = signal('');
  protected readonly pedindoSenha = signal(false);
  protected readonly chave = signal<ChaveDoisFatores | null>(null);
  protected readonly reservas = signal<string[] | null>(null);
  protected readonly campo = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });

  protected pedirSenha(): void {
    this.desistir();
    this.pedindoSenha.set(true);
    setTimeout(() => document.getElementById('senha-dois')?.focus());
  }
  protected desistir(): void {
    this.campo.reset();
    this.erro.set('');
    this.chave.set(null);
    this.pedindoSenha.set(false);
  }

  protected comSenha(desligar: boolean): Promise<void> {
    return this.enviar(async (senha) => {
      if (desligar) {
        this.dados.set(await this.servico.desligarDoisFatores(senha));
        this.desistir();
        this.avisos.sucesso('conta.dois_retirada');
      } else {
        const chave = await this.servico.iniciarDoisFatores(senha);
        this.desistir();
        this.chave.set(chave);
      }
    });
  }
  protected confirmar(): Promise<void> {
    return this.enviar(async (codigo) => {
      const { reservas } = await this.servico.confirmarDoisFatores(codigo);
      this.desistir();
      this.reservas.set(reservas);
      this.dados.set(await this.servico.conta());
      this.avisos.sucesso('conta.dois_pronta');
    });
  }
  /** Sem sessão informada, encerra todas as outras. */
  protected async encerrar(s: SessaoAberta | null): Promise<void> {
    this.ocupado.set(true);
    try {
      this.dados.set(await (s ? this.servico.encerrarMinha(s.id) : this.servico.encerrarOutras()));
      this.avisos.sucesso('seguranca.encerrada');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  private async enviar(acao: (valor: string) => Promise<void>): Promise<void> {
    this.campo.markAsTouched();
    if (this.campo.invalid || this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await acao(this.campo.value);
    } catch (e) {
      this.erro.set(paraErroApi(e).problema.codigo);
    } finally {
      this.ocupado.set(false);
    }
  }
}
