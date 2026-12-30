import { comecaCom, telefones } from '../../shared/buscar';
import { Component, computed, effect, inject, input, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { CamposEndereco } from '../../shared/campos-endereco';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import {
  dataValida,
  hojeIso,
  idade,
  MascaraPipe,
  simplificar,
  soDigitos,
  validaData,
  validaTelefone,
} from '../../shared/formatos';
import {
  camposPessoa,
  conferir,
  confirmarSaida,
  paraEnvio,
  paraFormulario,
  TEXTO,
} from '../../shared/formularios';
import { AlunosService } from './alunos.service';
import {
  Aluno,
  DadosAluno,
  PARENTESCOS,
  Parentesco,
  ResponsavelComAlunos,
  VinculoResponsavel,
} from './modelos';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposEndereco,
    Estado,
    MascaraPipe,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './aluno-form.html',
  styles: `
    .busca {
      width: 100%;
      max-width: 520px;
    }
    .responsavel {
      display: grid;
      gap: 12px;
      padding-top: 16px;
      border-top: 1px solid var(--linha);
    }
    .opcoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0 24px;
    }
  `,
})
export class AlunoForm {
  private readonly servico = inject(AlunosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  /** Ausente em um cadastro novo. */
  readonly id = input<string>();

  protected readonly parentescos = PARENTESCOS;
  protected readonly salvando = signal(false);
  protected readonly pagina = resource({
    params: () => this.id() ?? 'novo',
    loader: async ({ params }) => {
      const [responsaveis, aluno] = await Promise.all([
        this.servico.responsaveis(),
        params === 'novo' ? null : this.servico.obter(Number(params)),
      ]);
      return { responsaveis, aluno };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );

  protected readonly form = this.fb.group({
    ...camposPessoa(this.fb),
    genero: this.fb.nonNullable.control(''),
    entrada: this.fb.nonNullable.control(hojeIso(), [Validators.required, validaData]),
    observacao: this.fb.nonNullable.control(''),
    responsaveis: this.fb.array([this.linha()]),
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly menor = computed(() => {
    const n = this.valores().nascimento ?? '';
    return dataValida(n) && idade(n) < 18;
  });
  protected readonly procura = signal('');
  protected readonly encontrados = computed(() => {
    const usados = new Set(this.valores().responsaveis?.map((r) => r.responsavelId));
    const termo = simplificar(this.procura()).trim();
    const digitos = soDigitos(termo);
    if (termo.length < 2) return [];
    return (this.dados()?.responsaveis ?? [])
      .filter(
        (r) =>
          !usados.has(r.id) &&
          (comecaCom(r.nome, termo) ||
            (digitos.length > 3 && telefones(r.telefone, '').some((x) => x.startsWith(digitos)))),
      )
      .slice(0, 8);
  });

  constructor() {
    this.form.controls.nascimento.addValidators(Validators.required);
    this.form.controls.responsaveis.clear();
    effect(() => {
      const d = this.dados();
      if (d) this.preencher(d.aluno);
    });
  }

  protected get linhas() {
    return this.form.controls.responsaveis.controls;
  }
  protected nomes = (r: ResponsavelComAlunos) => r.alunos.map((a) => a.nome).join(', ');

  protected vincular(r: ResponsavelComAlunos, campo: HTMLInputElement): void {
    this.incluir({ responsavelId: r.id, nome: r.nome, telefone: r.telefone, email: r.email });
    campo.value = '';
    this.procura.set('');
  }

  protected incluir(v: Partial<VinculoResponsavel> = {}): void {
    this.form.controls.responsaveis.push(this.linha({ principal: !this.linhas.length, ...v }));
    this.form.markAsDirty();
    const i = this.linhas.length - 1;
    setTimeout(() =>
      document.querySelector<HTMLElement>(`#responsavel-${i} :is(input, select):enabled`)?.focus(),
    );
  }

  protected remover(i: number): void {
    const eraPrincipal = this.linhas[i].controls.principal.value;
    this.form.controls.responsaveis.removeAt(i);
    if (eraPrincipal && this.linhas.length) this.tornarPrincipal(0);
    this.form.markAsDirty();
    setTimeout(() => document.getElementById('incluir')?.focus());
  }

  protected tornarPrincipal(i: number): void {
    this.linhas.forEach((l, j) => l.controls.principal.setValue(i === j));
    this.form.markAsDirty();
  }

  protected async salvar(): Promise<void> {
    if (this.salvando() || !conferir(this.form)) return;
    const { responsaveis, ...resto } = this.form.getRawValue();
    const envio: DadosAluno = {
      ...paraEnvio(resto),
      responsaveis: responsaveis.map((r) => paraEnvio(r as VinculoResponsavel)),
    };
    const atual = this.dados()?.aluno;
    this.salvando.set(true);
    try {
      const a = await (atual ? this.servico.gravar(atual.id, envio) : this.servico.criar(envio));
      this.form.markAsPristine();
      this.avisos.sucesso(atual ? 'alunos.salvo' : 'alunos.criado', { codigo: a.codigo });
      await this.router.navigate(['/alunos', a.id], { replaceUrl: true });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);

  private preencher(a: Aluno | null): void {
    this.form.controls.responsaveis.clear();
    if (a) {
      this.form.patchValue({ ...paraFormulario(a), responsaveis: [] });
      for (const r of a.responsaveis) this.form.controls.responsaveis.push(this.linha(r));
    }
    this.form.markAsPristine();
  }

  private linha(v: Partial<VinculoResponsavel> = {}) {
    const g = this.fb.nonNullable.group({
      responsavelId: this.fb.control<number | null>(v.responsavelId ?? null),
      nome: [v.nome ?? '', TEXTO],
      telefone: ['', validaTelefone],
      email: [v.email ?? '', Validators.email],
      parentesco: this.fb.nonNullable.control<Parentesco | ''>(
        v.parentesco ?? '',
        Validators.required,
      ),
      principal: [v.principal ?? false],
      recebeComunicados: [v.recebeComunicados ?? true],
    });
    g.patchValue({ telefone: paraFormulario({ telefone: v.telefone ?? '' }).telefone });
    return g;
  }
}
