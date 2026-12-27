import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiDeleteOutline, mdiPlus } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { MateriaisService } from './materiais.service';
import { Criterio, Material } from './modelos';

const PONTOS = [Validators.required, Validators.min(0.01), Validators.max(100)];

function minimoAteOsPontos(g: AbstractControl): ValidationErrors | null {
  const minimo = g.get('minimo')!;
  const pontos = g.get('pontos')!.value as number | null;
  const valor = minimo.value as number | null;
  minimo.setErrors(
    valor !== null && (valor <= 0 || (pontos !== null && valor > pontos)) ? { faixa: true } : null,
  );
  return null;
}
function nomesDiferentes(lista: AbstractControl): ValidationErrors | null {
  const nomes = (lista as FormArray).controls
    .map((c) => String(c.get('nome')!.value).trim().toLowerCase())
    .filter(Boolean);
  return new Set(nomes).size < nomes.length ? { repetido: true } : null;
}

@Component({
  imports: [
    CabecalhoPagina,
    Estado,
    Etiqueta,
    Icone,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './criterios.html',
  styleUrl: './criterios.scss',
})
export class Criterios {
  private readonly servico = inject(MateriaisService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly fb = inject(FormBuilder);
  readonly id = input.required<string>();

  protected readonly podeEditar = inject(SessaoService).pode('criterios:editar');
  protected readonly icones = { incluir: mdiPlus, remover: mdiDeleteOutline };
  protected readonly salvando = signal(false);
  protected readonly material = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly dados = computed(() =>
    this.material.hasValue() ? this.material.value() : undefined,
  );

  protected readonly form = this.fb.group({
    mediaMinima: this.fb.control<number | null>(60, PONTOS),
    criterios: this.fb.array([this.linha()], nomesDiferentes),
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly total = computed(
    () =>
      (this.valores().criterios ?? []).reduce((s, c) => s + Math.round((c.pontos ?? 0) * 100), 0) /
      100,
  );
  protected readonly falta = computed(() => Math.round((100 - this.total()) * 100) / 100);
  protected readonly media = computed(() => this.valores().mediaMinima);
  protected readonly comMinimo = computed(() =>
    (this.valores().criterios ?? []).filter((c) => c.minimo && c.nome),
  );

  constructor() {
    effect(() => {
      const m = this.dados();
      if (m) this.preencher(m);
    });
  }

  protected get linhas() {
    return this.form.controls.criterios.controls;
  }

  protected incluir(): void {
    this.form.controls.criterios.push(this.linha());
    this.form.markAsDirty();
    setTimeout(() => document.getElementById(`nome-${this.linhas.length - 1}`)?.focus());
  }

  protected remover(i: number): void {
    this.form.controls.criterios.removeAt(i);
    this.form.markAsDirty();
    setTimeout(() => document.getElementById('incluir')?.focus());
  }

  protected async salvar(ativar: boolean): Promise<void> {
    this.form.markAllAsTouched();
    if (this.salvando()) return;
    if (this.form.invalid) {
      document.querySelector<HTMLElement>('form input.ng-invalid')?.focus();
      return;
    }
    if (
      ativar &&
      !(await this.confirmacao.perguntar({
        titulo: 'criterios.ativar_titulo',
        texto: 'criterios.ativar_texto',
        confirmar: 'criterios.ativar',
        dados: { material: this.dados()?.nome },
      }))
    )
      return;
    const v = this.form.getRawValue();
    await this.executar(
      () =>
        this.servico.gravarCriterios(Number(this.id()), {
          mediaMinima: v.mediaMinima!,
          criterios: v.criterios as Criterio[],
          ativar,
        }),
      ativar ? 'criterios.ativado' : 'criterios.rascunho_salvo',
    );
  }

  protected async descartar(): Promise<void> {
    if (
      await this.confirmacao.perguntar({
        titulo: 'criterios.descartar_titulo',
        texto: 'criterios.descartar_texto',
        confirmar: 'criterios.descartar',
      })
    )
      await this.executar(
        () => this.servico.descartarRascunho(Number(this.id())),
        'criterios.descartado',
      );
  }

  podeSair(): boolean | Promise<boolean> {
    return (
      !this.form.dirty ||
      this.confirmacao.perguntar({
        titulo: 'sair.titulo',
        texto: 'sair.texto',
        confirmar: 'sair.confirmar',
      })
    );
  }

  private async executar(acao: () => Promise<Material>, aviso: string): Promise<void> {
    this.salvando.set(true);
    try {
      this.material.set(await acao());
      this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  private preencher(m: Material): void {
    const e = m.rascunho ?? m.ativo;
    const lista = this.form.controls.criterios;
    lista.clear({ emitEvent: false });
    for (const c of e?.criterios ?? []) lista.push(this.linha(c), { emitEvent: false });
    this.form.controls.mediaMinima.setValue(e?.mediaMinima ?? 60, { emitEvent: false });
    this.form.updateValueAndValidity();
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  private linha(c?: Criterio) {
    return this.fb.group(
      {
        nome: this.fb.nonNullable.control(c?.nome ?? '', [
          Validators.required,
          Validators.pattern(/\S/),
          Validators.maxLength(60),
        ]),
        pontos: this.fb.control<number | null>(c?.pontos ?? null, PONTOS),
        minimo: this.fb.control<number | null>(c?.minimo ?? null),
      },
      { validators: minimoAteOsPontos },
    );
  }
}
