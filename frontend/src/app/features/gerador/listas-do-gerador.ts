import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { DataLocalPipe } from '../../shared/formatos';
import { GeradorService } from './gerador.service';
import { MAX_MATERIAL, MAX_QUANTIDADE, PainelGerador, PedidoLivro } from './modelos';

const texto = (valida = false) =>
  new FormControl('', { nonNullable: true, validators: valida ? [Validators.required] : [] });

/** Materiais e pedidos de livros: listas que ficam guardadas para a equipe. */
@Component({
  selector: 'cca-listas-do-gerador',
  imports: [
    Campo,
    DataLocalPipe,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (tipo() === 'm') {
        @if (editar()) {
          <form class="pilha" [formGroup]="material" (ngSubmit)="gravarMaterial()">
            <cca-campo
              rotulo="gerador.material"
              [controle]="material.controls.nome"
              [maximo]="maximos.material"
            />
            <cca-campo
              rotulo="gerador.quantidade"
              [controle]="material.controls.quantidade"
              [maximo]="maximos.quantidade"
            />
            <mat-form-field appearance="outline">
              <mat-label>{{ t('gerador.entregar_para') }}</mat-label>
              <select matNativeControl formControlName="professor">
                <option value=""></option>
                @for (p of painel().professores; track p) {
                  <option [value]="p">{{ p }}</option>
                }
              </select>
            </mat-form-field>
            <button mat-flat-button [disabled]="ocupado()">
              {{ t('gerador.incluir_material') }}
            </button>
          </form>
        }
        <ul class="itens">
          @for (m of painel().materiais; track m.id) {
            <li>
              <span>
                <b>{{ m.nome }}</b> {{ m.quantidade }}
                <span class="suave">{{ m.professor || t('gerador.sem_professor') }}</span>
              </span>
              @if (editar() && m.podeMudar) {
                <button
                  mat-stroked-button
                  type="button"
                  [attr.aria-label]="t('gerador.apagar') + ': ' + m.nome"
                  (click)="apagar(m.id, m.nome)"
                >
                  {{ t('gerador.apagar') }}
                </button>
              }
            </li>
          } @empty {
            <li class="suave">{{ t('gerador.sem_materiais') }}</li>
          }
        </ul>
      } @else {
        @if (editar()) {
          <form class="pilha" [formGroup]="pedido" (ngSubmit)="gravarPedido()">
            <mat-form-field appearance="outline">
              <mat-label>{{ t('gerador.aluno') }}</mat-label>
              <select matNativeControl formControlName="alunoId">
                <option value=""></option>
                @for (a of painel().alunos; track a.id) {
                  <option [value]="a.id">{{ a.nome }} ({{ a.codigo }})</option>
                }
              </select>
              <mat-error>{{ t('campos.required') }}</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ t('gerador.livro_pedido') }}</mat-label>
              <select matNativeControl formControlName="livroId">
                <option value=""></option>
                @for (l of painel().livros; track l.id) {
                  <option [value]="l.id">{{ l.nome }}</option>
                }
              </select>
              <mat-error>{{ t('campos.required') }}</mat-error>
            </mat-form-field>
            <cca-campo rotulo="gerador.chegada" tipo="date" [controle]="pedido.controls.chegada" />
            <cca-campo rotulo="gerador.entrega" tipo="date" [controle]="pedido.controls.entrega" />
            <div class="acoes">
              <button mat-flat-button [disabled]="ocupado()">
                {{ t(emEdicao() ? 'gerador.salvar_pedido' : 'gerador.incluir_pedido') }}
              </button>
              @if (emEdicao()) {
                <button mat-stroked-button type="button" (click)="limparPedido()">
                  {{ t('acoes.cancelar') }}
                </button>
              }
            </div>
          </form>
        }
        <ul class="itens">
          @for (p of painel().pedidos; track p.id) {
            <li>
              <span>
                <b>{{ p.aluno }}</b> {{ p.livro }}
                <span class="suave">
                  @if (p.entrega) {
                    {{ t('gerador.entregue') }} {{ p.entrega | dataLocal }}
                  } @else if (p.chegada) {
                    {{ t('gerador.chegou') }} {{ p.chegada | dataLocal }}
                  } @else {
                    {{ t('gerador.aguardando') }}
                  }
                </span>
              </span>
              @if (editar() && p.podeMudar) {
                <span class="acoes">
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="t('gerador.editar') + ': ' + p.aluno"
                    (click)="abrirPedido(p)"
                  >
                    {{ t('gerador.editar') }}
                  </button>
                  <button
                    mat-stroked-button
                    type="button"
                    [attr.aria-label]="t('gerador.apagar') + ': ' + p.aluno"
                    (click)="apagar(p.id, p.aluno)"
                  >
                    {{ t('gerador.apagar') }}
                  </button>
                </span>
              }
            </li>
          } @empty {
            <li class="suave">{{ t('gerador.sem_pedidos') }}</li>
          }
        </ul>
      }
    </ng-container>
  `,
  styles: `
    form {
      gap: 8px;
      margin-bottom: 16px;
    }
    mat-form-field {
      width: 100%;
    }
  `,
})
export class ListasDoGerador {
  readonly tipo = input.required<'m' | 'lv'>();
  readonly painel = input.required<PainelGerador>();
  readonly editar = input(false);
  readonly mudou = output<PainelGerador>();

  private readonly servico = inject(GeradorService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly ocupado = signal(false);
  protected readonly maximos = { material: MAX_MATERIAL, quantidade: MAX_QUANTIDADE };
  private readonly editando = signal<number | null>(null);
  protected readonly emEdicao = computed(() => this.editando() !== null);

  protected readonly material = new FormGroup({
    nome: texto(true),
    quantidade: texto(),
    professor: texto(),
  });
  protected readonly pedido = new FormGroup({
    alunoId: texto(true),
    livroId: texto(true),
    chegada: texto(),
    entrega: texto(),
  });

  protected async gravarMaterial(): Promise<void> {
    if (this.material.invalid) return this.material.markAllAsTouched();
    if (await this.enviar(this.servico.incluirMaterial(this.material.getRawValue())))
      this.material.reset();
  }
  protected async gravarPedido(): Promise<void> {
    if (this.pedido.invalid) return this.pedido.markAllAsTouched();
    const { alunoId, livroId, ...datas } = this.pedido.getRawValue();
    if (datas.chegada && datas.entrega && datas.entrega < datas.chegada)
      return this.pedido.controls.entrega.setErrors({ ordem: true });
    const dados = { alunoId: Number(alunoId), livroId: Number(livroId), ...datas };
    if (await this.enviar(this.servico.gravarPedido(this.editando(), dados))) this.limparPedido();
  }
  protected abrirPedido(p: PedidoLivro): void {
    this.editando.set(p.id);
    const { chegada, entrega } = p;
    this.pedido.setValue({
      alunoId: String(p.alunoId),
      livroId: String(p.livroId),
      chegada,
      entrega,
    });
  }
  protected limparPedido(): void {
    this.editando.set(null);
    this.pedido.reset();
  }
  protected async apagar(id: number, nome: string): Promise<void> {
    // Guardado antes da pergunta: a aba pode mudar enquanto a janela fecha.
    const material = this.tipo() === 'm';
    const sim = await this.confirmacao.perguntar({
      titulo: 'gerador.apagar_titulo',
      texto: 'gerador.apagar_texto',
      confirmar: 'gerador.apagar',
      dados: { nome },
    });
    if (!sim) return;
    const foi = await this.enviar(
      material ? this.servico.apagarMaterial(id) : this.servico.apagarPedido(id),
    );
    if (foi && !material && this.editando() === id) this.limparPedido();
  }
  private async enviar(resposta: Promise<PainelGerador>): Promise<boolean> {
    this.ocupado.set(true);
    try {
      this.mudou.emit(await resposta);
      return true;
    } catch (e) {
      this.avisos.erro(e);
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
}
