import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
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
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiDeleteOutline } from '@mdi/js';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { Icone } from '../../shared/icone';
import { MAX_PAGINAS } from '../andamento/modelos';
import { LivrosService } from './livros.service';
import {
  Avaliacao,
  Criterio,
  lacunas,
  Livro,
  LivroEnviado,
  MAX_UNIDADES,
  provasDoLivro,
  Publico,
  ValorNaProva,
} from './modelos';
import { PdfDoLivroCartao } from './pdf-do-livro';
import { ProvasDoLivro } from './provas-do-livro';
import { LinhaPrevia, PreviaBoletim } from './previa-boletim';

const PONTOS = [Validators.required, Validators.min(0.01), Validators.max(100)];
const INTEIRO = [Validators.min(1), Validators.max(MAX_UNIDADES), Validators.pattern(/^\d+$/)];
const PONTOS_DA_PROVA = [Validators.min(0.01), Validators.max(100)];
const TEXTO = [Validators.required, Validators.pattern(/\S/)];

const somar = (pontos: (number | null)[]): number =>
  pontos.reduce<number>((s, p) => s + Math.round((p ?? 0) * 100), 0) / 100;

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
function provaCabeNoLivro(g: AbstractControl): ValidationErrors | null {
  const porProva = g.get('unidadesPorProva')!;
  const unidades = g.get('unidades')!.value as number | null;
  const passou = unidades !== null && porProva.value !== null && porProva.value > unidades;
  if (passou) porProva.setErrors({ ...porProva.errors, passou: true });
  else if (porProva.hasError('passou')) porProva.updateValueAndValidity({ onlySelf: true });
  return null;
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
    PdfDoLivroCartao,
    PreviaBoletim,
    ProvasDoLivro,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './livro.html',
  styleUrl: './livro.scss',
})
export class PaginaLivro {
  private readonly servico = inject(LivrosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly mediaPadrao = inject(SessaoService).atual()?.parametros.mediaPadrao ?? null;
  /** Número do livro ou "novo". */
  readonly id = input.required<string>();

  protected readonly podeEditar = inject(SessaoService).pode('materiais:editar');
  protected readonly podeEnviarPdf = inject(SessaoService).pode('materiais:pdf');
  protected readonly podeGerar = inject(SessaoService).pode('gerador:ver');
  protected provasDe = (l: Livro): string[] => provasDoLivro(l.ativo);
  protected readonly iconeRemover = mdiDeleteOutline;
  protected readonly maxPaginas = MAX_PAGINAS;
  protected readonly maxUnidades = MAX_UNIDADES;
  protected readonly publicos: Publico[] = ['GERAL', 'INFANTIL'];
  protected readonly salvando = signal(false);

  protected readonly pagina = resource({
    params: () => this.id(),
    loader: async ({ params }) => {
      const [livros, idiomas, livro] = await Promise.all([
        this.servico.listar(),
        this.servico.idiomas(),
        params === 'novo' ? null : this.servico.obter(Number(params)),
      ]);
      return { livros, idiomas, livro };
    },
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly livro = computed(() => this.dados()?.livro ?? null);
  protected readonly colecoes = computed(() => [
    ...new Set(this.dados()?.livros.map((l) => l.colecao)),
  ]);
  protected readonly outros = computed(
    () => this.dados()?.livros.filter((l) => l.id !== this.livro()?.id) ?? [],
  );
  protected readonly modelos = computed(() => this.outros().filter((l) => l.ativo));

  protected readonly form = this.fb.group(
    {
      nome: this.fb.nonNullable.control('', [...TEXTO, Validators.maxLength(80)]),
      colecao: this.fb.nonNullable.control('', TEXTO),
      idioma: this.fb.nonNullable.control('', Validators.required),
      nivel: this.fb.control<string | null>(null),
      publico: this.fb.nonNullable.control<Publico>('GERAL'),
      editora: this.fb.nonNullable.control(''),
      paginas: this.fb.control<number | null>(null, [
        Validators.min(1),
        Validators.max(MAX_PAGINAS),
        Validators.pattern(/^\d*$/),
      ]),
      descricao: this.fb.nonNullable.control(''),
      proximoId: this.fb.control<number | null>(null),
      disponivel: this.fb.nonNullable.control(true),
      unidades: this.fb.control<number | null>(null, INTEIRO),
      unidadesPorProva: this.fb.control<number | null>(null, INTEIRO),
      mediaMinima: this.fb.control<number | null>(this.mediaPadrao, PONTOS),
      cadaProva: this.fb.nonNullable.control(false),
      criterios: this.fb.array([this.linha()], nomesDiferentes),
    },
    { validators: provaCabeNoLivro },
  );
  protected readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly niveis = computed(
    () => this.dados()?.idiomas.find((i) => i.nome === this.valores().idioma)?.niveis ?? [],
  );
  protected readonly seguintes = computed(() =>
    this.outros().filter((l) => l.idioma === this.valores().idioma),
  );
  protected readonly lacunas = computed(() =>
    lacunas(this.valores().unidades, this.valores().unidadesPorProva),
  );
  private readonly quantasProvas = computed(() => this.lacunas().length);
  protected readonly sobra = computed(() => {
    const { unidades, unidadesPorProva } = this.valores();
    return this.lacunas().length > 0 && unidades! % unidadesPorProva! !== 0;
  });
  protected readonly cadaProva = computed(() => !!this.valores().cadaProva);
  protected readonly linhasPrevia = computed(() =>
    (this.valores().criterios ?? []).map((c): LinhaPrevia => ({
      nome: c.nome ?? '',
      pontos: c.pontos ?? null,
      minimo: c.minimo ?? null,
      livre: this.cadaProva() && !!c.livre,
      porProva: this.cadaProva()
        ? this.lacunas().map((_, i) => ({
            pontos: c.livre ? null : (c.provas?.[i]?.pontos ?? null),
            minimo: (!c.livre && c.temMinimo && c.provas?.[i]?.minimo) || null,
          }))
        : null,
    })),
  );
  protected readonly total = computed(() => somar(this.linhasPrevia().map((c) => c.pontos)));
  /** Soma de cada prova, quando cada uma tem os próprios valores. */
  protected readonly totais = computed(() =>
    this.cadaProva()
      ? this.lacunas().map((_, i) => somar(this.linhasPrevia().map((c) => c.porProva![i].pontos)))
      : null,
  );
  protected readonly falta = computed(() => Math.round((100 - this.total()) * 100) / 100);
  protected readonly media = computed(() => this.valores().mediaMinima ?? 0);
  protected readonly comMinimo = computed(() =>
    this.linhasPrevia().filter((c) => c.nome && (c.minimo || c.porProva?.some((p) => p.minimo))),
  );
  /** Algum critério é dividido pelo professor em cada turma. */
  protected readonly comLivre = computed(() => this.linhasPrevia().some((c) => c.livre));
  protected readonly completa = computed(() => {
    const totais = this.totais();
    if (!totais) return this.falta() === 0 && this.lacunas().length > 0;
    // Mínimo marcado e esquecido em uma prova não pode passar em silêncio.
    const semMinimo = (this.valores().criterios ?? []).some(
      (c, i) => c.temMinimo && !c.livre && this.linhasPrevia()[i].porProva!.some((p) => !p.minimo),
    );
    if (!totais.length || semMinimo) return false;
    if (!this.comLivre()) return totais.every((x) => x === 100);
    const semPontos = this.linhasPrevia().some(
      (c) => !c.livre && c.porProva!.some((p) => p.pontos === null),
    );
    return !semPontos && totais.every((x) => x > 0 && x < 100);
  });

  constructor() {
    effect(() => {
      const livro = this.livro();
      // Sem isto, cada tecla digitada recarregaria o formulário.
      if (this.dados()) untracked(() => this.preencher(livro));
    });
    effect(() => {
      const quantas = this.quantasProvas();
      const cadaProva = this.cadaProva();
      untracked(() => this.ajustarProvas(quantas, cadaProva));
    });
  }

  protected get linhas() {
    return this.form.controls.criterios.controls;
  }

  /** Nível e próximo livro pertencem ao idioma: trocar o idioma limpa os dois. */
  protected trocarIdioma(): void {
    this.form.patchValue({ nivel: null, proximoId: null });
  }

  protected copiarDe(id: string): void {
    const origem = this.outros().find((l) => l.id === Number(id))?.ativo;
    if (!origem) return;
    this.preencherAvaliacao(origem);
    this.form.markAsDirty();
  }

  protected readonly pelasTarefas = computed(() =>
    (this.valores().criterios ?? []).findIndex((c) => c.tarefas),
  );
  /** Só um critério por livro sai das tarefas de casa; -1 é nenhum. */
  protected escolherTarefas(n: number): void {
    this.linhas.forEach((l, i) => l.controls.tarefas.setValue(i === n));
    this.form.markAsDirty();
  }

  protected mudarLivre(): void {
    this.ajustarProvas(this.lacunas().length, this.cadaProva());
  }

  protected incluir(): void {
    this.form.controls.criterios.push(this.linha());
    this.ajustarProvas(this.lacunas().length, this.cadaProva());
    this.form.markAsDirty();
    setTimeout(() => document.getElementById(`criterio-${this.linhas.length - 1}`)?.focus());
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
      document.querySelector<HTMLElement>('form :is(input, select, textarea).ng-invalid')?.focus();
      return;
    }
    const nome = this.form.controls.nome.value.trim();
    if (
      ativar &&
      !(await this.confirmacao.perguntar({
        titulo: 'livros.ativar_titulo',
        texto: 'livros.ativar_texto',
        confirmar: 'livros.ativar',
        dados: { livro: nome },
      }))
    )
      return;
    const { unidades, unidadesPorProva, mediaMinima, criterios, cadaProva, ...dados } =
      this.form.getRawValue();
    const envio: LivroEnviado = {
      ...dados,
      avaliacao: {
        unidades,
        unidadesPorProva,
        mediaMinima: mediaMinima!,
        criterios: criterios.map(({ nome, pontos, minimo, livre, tarefas }) => ({
          nome,
          pontos: pontos ?? 0,
          minimo,
          ...(cadaProva && livre ? { livre } : {}),
          ...(tarefas ? { tarefas } : {}),
        })),
        porProva: cadaProva
          ? this.lacunas().map((_, i) => this.linhasPrevia().map((c) => c.porProva![i]))
          : null,
      },
      ativar,
    };
    const atual = this.livro();
    await this.executar(
      () => (atual ? this.servico.gravar(atual.id, envio) : this.servico.criar(envio)),
      ativar ? 'livros.ativado' : 'livros.salvo',
    );
  }

  protected async descartar(): Promise<void> {
    if (
      await this.confirmacao.perguntar({
        titulo: 'livros.descartar_titulo',
        texto: 'livros.descartar_texto',
        confirmar: 'livros.descartar',
      })
    )
      await this.executar(
        () => this.servico.descartarRascunho(this.livro()!.id),
        'livros.descartado',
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

  private async executar(acao: () => Promise<Livro>, aviso: string): Promise<void> {
    this.salvando.set(true);
    try {
      const livro = await acao();
      this.form.markAsPristine();
      this.avisos.sucesso(aviso);
      if (this.id() === 'novo')
        await this.router.navigate(['/materiais', livro.id], { replaceUrl: true });
      else this.pagina.update((p) => p && { ...p, livro });
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  private preencher(l: Livro | null): void {
    this.form.reset(undefined, { emitEvent: false });
    if (l) {
      const {
        nome,
        colecao,
        idioma,
        nivel,
        publico,
        editora,
        descricao,
        paginas,
        proximoId,
        disponivel,
      } = l;
      this.form.patchValue(
        {
          nome,
          colecao,
          idioma,
          nivel,
          publico,
          editora,
          descricao,
          paginas,
          proximoId,
          disponivel,
        },
        { emitEvent: false },
      );
    }
    this.preencherAvaliacao(l?.rascunho ?? l?.ativo ?? null);
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  private preencherAvaliacao(a: Avaliacao | null): void {
    const lista = this.form.controls.criterios;
    lista.clear({ emitEvent: false });
    for (const [i, c] of (a?.criterios ?? []).entries())
      lista.push(
        this.linha(
          c,
          a!.porProva?.map((p) => p[i]),
        ),
        { emitEvent: false },
      );
    this.form.patchValue({
      cadaProva: !!a?.porProva,
      unidades: a?.unidades ?? null,
      unidadesPorProva: a?.unidadesPorProva ?? null,
      mediaMinima: a?.mediaMinima ?? this.mediaPadrao,
    });
    this.ajustarProvas(this.lacunas().length, !!a?.porProva);
  }

  /**
   * Deixa valendo só os campos do modo escolhido. Prova que sobra fica guardada, desligada: quem apaga
   * a quantidade de unidades para corrigir não perde o que digitou.
   */
  private ajustarProvas(quantas: number, cadaProva: boolean): void {
    const ligar = (c: AbstractControl, sim: boolean) => {
      if (sim && c.disabled) c.enable({ emitEvent: false });
      else if (!sim && c.enabled) c.disable({ emitEvent: false });
    };
    for (const { controls: c } of this.linhas) {
      if (cadaProva)
        while (c.provas.length < quantas)
          // Começa com o valor que o critério já tinha: só se muda o que é diferente.
          c.provas.push(this.valor({ pontos: c.pontos.value, minimo: c.minimo.value }), {
            emitEvent: false,
          });
      ligar(c.pontos, !cadaProva);
      ligar(c.minimo, !cadaProva);
      c.provas.controls.forEach((p, i) => ligar(p, cadaProva && !c.livre.value && i < quantas));
    }
    this.form.updateValueAndValidity();
  }

  private valor(v: ValorNaProva) {
    return this.fb.group(
      {
        pontos: this.fb.control<number | null>(v.pontos, PONTOS_DA_PROVA),
        minimo: this.fb.control<number | null>(v.minimo),
      },
      { validators: minimoAteOsPontos },
    );
  }

  private linha(c?: Criterio, provas?: ValorNaProva[]) {
    return this.fb.group(
      {
        nome: this.fb.nonNullable.control(c?.nome ?? '', [...TEXTO, Validators.maxLength(60)]),
        pontos: this.fb.control<number | null>(c?.pontos || null, PONTOS),
        minimo: this.fb.control<number | null>(c?.minimo ?? null),
        livre: this.fb.nonNullable.control(!!c?.livre),
        tarefas: this.fb.nonNullable.control(!!c?.tarefas),
        temMinimo: this.fb.nonNullable.control(!!(c?.minimo || provas?.some((p) => p.minimo))),
        provas: this.fb.array((provas ?? []).map((p) => this.valor(p))),
      },
      { validators: minimoAteOsPontos },
    );
  }
}
