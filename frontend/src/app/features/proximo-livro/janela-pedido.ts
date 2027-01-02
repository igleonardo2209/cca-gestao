import { Component, computed, ElementRef, inject, resource, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { lerReais, reais, validaReais } from '../../shared/dinheiro';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir, TEXTO } from '../../shared/formularios';
import { AlunosService } from '../alunos/alunos.service';
import {
  Forma,
  FORMAS,
  MAX_PAGADOR,
  MAX_VALOR,
  Opcao,
  PainelProximoLivro,
  PedidoDeLivro,
} from './modelos';
import { ProximoLivroService } from './proximo-livro.service';

/** Quem pagou não está no cadastro do aluno. */
const OUTRA = '#outra';

/** O pagamento do próximo livro de um aluno. O livro já vem escolhido pela sequência da turma. */
@Component({
  imports: [
    Campo,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    TranslocoDirective,
  ],
  template: `
    <form *transloco="let t" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
      <h2 mat-dialog-title>
        {{ t(d.compra ? 'proximo_livro.corrigir_titulo' : 'proximo_livro.solicitar') }}
      </h2>
      <mat-dialog-content class="pilha">
        <dl class="resumo">
          <div>
            <dt>{{ t('horarios.aluno') }}</dt>
            <dd>{{ d.aluno }}</dd>
          </div>
          @if (d.turma) {
            <div>
              <dt>{{ t('turmas.turma') }}</dt>
              <dd>{{ d.emoji }} {{ d.turma }} · {{ d.livroAtual }}</dd>
            </div>
          }
        </dl>
        @if (!escolhas.isLoading()) {
          <mat-form-field appearance="outline" class="livro">
            <mat-label>{{ t('proximo_livro.livro') }}</mat-label>
            <select matNativeControl formControlName="livroId">
              @if (!d.livroId) {
                <option [ngValue]="null"></option>
              }
              @for (o of livros(); track o.id) {
                <option [ngValue]="o.id">{{ o.nome }}</option>
              }
            </select>
            <mat-hint>{{ t('proximo_livro.' + ajuda(), { livro: d.livro }) }}</mat-hint>
            <mat-error>{{ t('campos.required') }}</mat-error>
          </mat-form-field>
        }
        <div class="dupla">
          <cca-campo
            rotulo="proximo_livro.valor"
            [decimal]="true"
            [maximo]="12"
            [controle]="form.controls.valor"
          />
          <cca-campo rotulo="proximo_livro.data" tipo="date" [controle]="form.controls.data" />
        </div>
        @if (!pessoas.isLoading()) {
          <mat-form-field appearance="outline">
            <mat-label>{{ t('proximo_livro.pagador') }}</mat-label>
            <select matNativeControl formControlName="quem">
              @for (p of nomes(); track p) {
                <option [ngValue]="p">{{ p }}</option>
              }
              <option [ngValue]="outra">{{ t('proximo_livro.outra') }}</option>
            </select>
            @if (quem() !== outra) {
              <mat-hint>{{ t('proximo_livro.outra_ajuda') }}</mat-hint>
            }
          </mat-form-field>
          @if (quem() === outra) {
            <cca-campo
              rotulo="proximo_livro.nome_pagador"
              [maximo]="maximo"
              [controle]="form.controls.pagador"
            />
          }
        }
        <mat-form-field appearance="outline">
          <mat-label>{{ t('proximo_livro.forma') }}</mat-label>
          <select matNativeControl formControlName="forma">
            <option [ngValue]="null"></option>
            @for (f of formas; track f) {
              <option [ngValue]="f">{{ t('proximo_livro.f_' + f) }}</option>
            }
          </select>
          <mat-error>{{ t('campos.required') }}</mat-error>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (d.compra) {
          <button
            mat-stroked-button
            type="button"
            class="desfazer"
            [disabled]="ocupado()"
            (click)="desfazer()"
          >
            {{ t('proximo_livro.desfazer') }}
          </button>
        }
        <button mat-stroked-button type="button" mat-dialog-close>{{ t('acoes.cancelar') }}</button>
        <button
          mat-flat-button
          [disabled]="ocupado() || pessoas.isLoading() || escolhas.isLoading()"
        >
          {{ t(d.compra ? 'proximo_livro.salvar' : 'proximo_livro.confirmar') }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .resumo {
      display: grid;
      gap: 8px;
      margin: 0 0 12px;
    }
    .resumo div {
      display: grid;
      gap: 2px;
    }
    dt {
      color: var(--texto-suave);
      font-size: 0.875rem;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .livro select {
      font-weight: 700;
    }
    .dupla {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
      gap: 0 16px;
    }
    mat-dialog-actions {
      flex-wrap: wrap;
      gap: 8px;
    }
    .desfazer {
      margin-right: auto;
    }
  `,
})
export class JanelaPedido {
  protected readonly d = inject<PedidoDeLivro>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<JanelaPedido, PainelProximoLivro>>(MatDialogRef);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly servico = inject(ProximoLivroService);
  private readonly alunos = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly formas = FORMAS;
  protected readonly maximo = MAX_PAGADOR;
  protected readonly outra = OUTRA;
  protected readonly ocupado = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    livroId: [this.d.livroId, Validators.required],
    valor: [
      this.d.compra ? reais(this.d.compra.valor) : '',
      {
        validators: [
          validaReais(),
          (c: AbstractControl<string>) =>
            (lerReais(c.value) ?? 0) > MAX_VALOR ? { reais: true } : null,
        ],
      },
    ],
    data: [
      this.d.compra?.data ?? hojeIso(),
      {
        validators: [
          Validators.required,
          validaData,
          (c: AbstractControl<string>) => (c.value > hojeIso() ? { passado: true } : null),
        ],
      },
    ],
    quem: [OUTRA],
    pagador: [this.d.compra?.pagador ?? '', { validators: TEXTO }],
    forma: [this.d.compra?.forma ?? (null as Forma | null), Validators.required],
  });
  protected readonly quem = toSignal(this.form.controls.quem.valueChanges, { initialValue: OUTRA });

  /** Do mesmo idioma, sem o que a turma já usa. Se a lista não vier, fica só o da sequência. */
  protected readonly escolhas = resource({
    loader: () => this.servico.livros().catch(() => []),
  });
  protected readonly livros = computed((): Opcao[] => {
    const { livroId, livro, idioma, livroAtual } = this.d;
    const l: Opcao[] = this.escolhas.hasValue()
      ? this.escolhas
          .value()
          .filter((x) => x.idioma === idioma && (x.nome !== livroAtual || x.id === livroId))
      : [];
    return livroId && !l.some((x) => x.id === livroId) ? [{ id: livroId, nome: livro }, ...l] : l;
  });
  private readonly livroId = toSignal(this.form.controls.livroId.valueChanges, {
    initialValue: this.d.livroId,
  });
  protected readonly ajuda = computed(() => {
    if (this.d.compra) return 'troca_comprado';
    if (!this.d.livroId) return 'escolha_ajuda';
    return this.livroId() === this.d.livroId ? 'troca_ajuda' : 'troca_feita';
  });

  /** O aluno e os responsáveis dele. Se a ficha não abrir, a pessoa escreve o nome. */
  protected readonly pessoas = resource({
    loader: async () => {
      const a = await this.alunos.obter(this.d.alunoId).catch(() => null);
      const responsaveis = [...(a?.responsaveis ?? [])].sort(
        (x, y) => Number(y.principal) - Number(x.principal),
      );
      const nomes = [...new Set([...responsaveis.map((r) => r.nome), this.d.aluno])];
      const antes = this.d.compra?.pagador;
      this.escolher(antes ? (nomes.includes(antes) ? antes : OUTRA) : nomes[0]);
      return nomes;
    },
  });
  protected readonly nomes = computed(() => (this.pessoas.hasValue() ? this.pessoas.value() : []));

  constructor() {
    this.form.controls.quem.valueChanges.subscribe((q) => {
      const { pagador } = this.form.controls;
      if (q === OUTRA) pagador.enable();
      else pagador.disable();
    });
  }
  private escolher(nome: string): void {
    this.form.controls.quem.setValue(nome);
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado() || !conferir(this.form, this.raiz)) return;
    const v = this.form.getRawValue();
    const pagamento = {
      valor: lerReais(v.valor)!,
      pagador: (v.quem === OUTRA ? v.pagador : v.quem).trim(),
      forma: v.forma!,
      data: v.data,
    };
    await this.gravar(
      () =>
        this.d.compra
          ? this.servico.corrigir(this.d.compra.id, v.livroId!, pagamento)
          : this.servico.solicitar(this.d.alunoId, v.livroId!, pagamento),
      this.d.compra ? 'proximo_livro.corrigido' : 'proximo_livro.solicitado',
    );
  }

  protected async desfazer(): Promise<void> {
    const sim = await this.confirmacao.perguntar({
      titulo: 'proximo_livro.desfazer_titulo',
      texto: 'proximo_livro.desfazer_texto',
      confirmar: 'proximo_livro.desfazer',
      dados: { aluno: this.d.aluno, livro: this.d.livro },
    });
    if (sim)
      await this.gravar(() => this.servico.desfazer(this.d.compra!.id), 'proximo_livro.desfeito');
  }

  private async gravar(acao: () => Promise<PainelProximoLivro>, aviso: string): Promise<void> {
    this.ocupado.set(true);
    try {
      this.ref.close(await acao());
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
}
