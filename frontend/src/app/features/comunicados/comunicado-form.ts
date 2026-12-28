import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Anexos } from '../../shared/anexos';
import { Anexo } from '../../shared/anexos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { hojeIso, validaData } from '../../shared/formatos';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { ComunicadosService } from './comunicados.service';
import { Prioridade, PRIORIDADES } from './modelos';

const deHojeEmDiante = (c: AbstractControl): ValidationErrors | null =>
  !c.value || c.value >= hojeIso() ? null : { futuro: true };

@Component({
  imports: [
    Anexos,
    CabecalhoPagina,
    Campo,
    Estado,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pronto()) {
        <cca-cabecalho-pagina
          [titulo]="atual() ? t('alunos.editar', { nome: atual()!.titulo }) : t('comunicados.novo')"
        />
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <cca-campo rotulo="calendario.titulo" [controle]="form.controls.titulo" />
            <div class="grade">
              <mat-form-field appearance="outline">
                <mat-label>{{ t('comunicados.prioridade') }}</mat-label>
                <select matNativeControl formControlName="prioridade">
                  @for (x of prioridades; track x) {
                    <option [value]="x">{{ t('comunicados.' + x) }}</option>
                  }
                </select>
              </mat-form-field>
              <cca-campo
                rotulo="comunicados.publicacao"
                tipo="date"
                [ajuda]="publicado() ? 'comunicados.ja_publicado' : 'comunicados.publicacao_ajuda'"
                [controle]="form.controls.publicacao"
              />
            </div>
            <cca-campo
              rotulo="comunicados.conteudo"
              [linhas]="10"
              [maximo]="5000"
              [controle]="form.controls.conteudo"
            />
          </section>
          <section class="cartao pilha">
            <h2>{{ t('anexos.titulo') }}</h2>
            <cca-anexos
              [editavel]="true"
              [anexos]="anexos()"
              (anexosChange)="mudarAnexos($event)"
            />
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">{{ t('comunicados.salvar') }}</button>
            <a
              mat-stroked-button
              [routerLink]="atual() ? ['/comunicados', id()] : '/comunicados'"
              >{{ t('acoes.cancelar') }}</a
            >
          </div>
        </form>
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class ComunicadoForm {
  private readonly servico = inject(ComunicadosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  readonly id = input<string>();
  private readonly envio = viewChild(Anexos);
  protected readonly prioridades = PRIORIDADES;
  protected readonly salvando = signal(false);
  protected readonly pagina = resource({
    params: () => (this.id() ? Number(this.id()) : undefined),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly atual = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly pronto = computed(() => !this.id() || !!this.atual());
  protected readonly publicado = computed(() => !!this.atual() && !this.atual()!.agendado);
  protected readonly anexos = linkedSignal<Anexo[]>(() => this.atual()?.anexos ?? []);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    titulo: ['', TEXTO],
    prioridade: ['NORMAL' as Prioridade],
    publicacao: [hojeIso(), [Validators.required, validaData, deHojeEmDiante]],
    conteudo: ['', TEXTO],
  });

  constructor() {
    effect(() => {
      const c = this.atual();
      if (!c) return;
      this.form.patchValue(c);
      // As pessoas já receberam: a data deixa de mudar.
      if (!c.agendado) this.form.controls.publicacao.disable();
      this.form.markAsPristine();
    });
  }

  protected mudarAnexos(lista: Anexo[]): void {
    this.anexos.set(lista);
    this.form.markAsDirty();
  }
  protected async salvar(): Promise<void> {
    if (this.salvando() || this.envio()?.ocupado() || !conferir(this.form)) return;
    this.salvando.set(true);
    try {
      const c = await this.servico.gravar(this.atual()?.id ?? null, {
        ...this.form.getRawValue(),
        anexoIds: this.anexos().map((a) => a.id),
      });
      this.form.markAsPristine();
      this.avisos.sucesso(c.agendado ? 'comunicados.salvo_agendado' : 'comunicados.salvo');
      await this.router.navigate(['/comunicados', c.id], { replaceUrl: true });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
