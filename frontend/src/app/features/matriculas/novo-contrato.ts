import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import {
  DataLocalPipe,
  mascarar,
  soDigitos,
  validaCep,
  validaCpf,
  validaTelefone,
} from '../../shared/formatos';
import { conferir, confirmarSaida, TEXTO } from '../../shared/formularios';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { CamposCondicoes, grupoCondicoes, lerCondicoes, paraCampos } from './condicoes';
import { FolhaContrato } from './folha-contrato';
import { MatriculasService } from './matriculas.service';
import {
  AlunoParaContrato,
  ContratoAberto,
  ESTADOS_CIVIS,
  EstadoCivil,
  OpcoesContrato,
  PedidoContrato,
  TipoContrato,
} from './modelos';

/** A secretaria completa os campos, confere o contrato pronto e só então ele recebe número. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposCondicoes,
    Celula,
    DataLocalPipe,
    Estado,
    FolhaContrato,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  templateUrl: './novo-contrato.html',
})
export class NovoContrato {
  private readonly servico = inject(MatriculasService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);
  private readonly fb = inject(FormBuilder);
  /** Vêm do endereço: da ficha do aluno ou da lista de rematrícula. */
  readonly aluno = input<string>();
  readonly ano = input<string>();
  readonly idioma = input<string>();

  protected readonly estados = ESTADOS_CIVIS;
  protected readonly tipos: TipoContrato[] = ['MATRICULA', 'REMATRICULA'];
  protected readonly ocupado = signal(false);
  /** O contrato montado com o que está nos campos. Mexeu em um campo, precisa conferir de novo. */
  protected readonly previa = signal<ContratoAberto | null>(null);
  private readonly folha = viewChild('folha', { read: ElementRef<HTMLElement> });

  protected readonly alunos = resource({
    params: () => (this.aluno() ? undefined : {}),
    loader: () => this.servico.alunos(),
  });
  protected readonly opcoes = resource({
    params: () => Number(this.aluno()) || undefined,
    loader: ({ params }) => this.servico.opcoes(params),
  });

  protected readonly form = this.fb.nonNullable.group({
    tipo: 'MATRICULA' as TipoContrato,
    ano: 0,
    idioma: ['', Validators.required],
    campanha: ['', TEXTO],
    cpf: ['', validaCpf],
    rg: '',
    orgao: '',
    estadoCivil: 'SOLTEIRO' as EstadoCivil,
    profissao: '',
    endereco: '',
    bairro: '',
    cep: ['', validaCep],
    cidade: '',
    residencial: ['', validaTelefone],
    celular: ['', validaTelefone],
    referencia1: ['', validaTelefone],
    referencia2: ['', validaTelefone],
    responsavelId: null as number | null,
    responsavelCpf: ['', validaCpf],
    responsavelRg: '',
    modeloId: [null as number | null, Validators.required],
    condicoes: grupoCondicoes(this.fb),
  });
  private readonly responsavelId = toSignal(this.form.controls.responsavelId.valueChanges, {
    initialValue: null,
  });
  private readonly idiomaEscolhido = toSignal(this.form.controls.idioma.valueChanges);
  private readonly modeloId = toSignal(this.form.controls.modeloId.valueChanges);
  protected readonly modelo = computed(() =>
    this.opcoes.value()?.modelos.find((m) => m.id === this.modeloId()),
  );
  /** A coleção do livro não está em nenhum modelo: quem faz o contrato escolhe. */
  protected readonly escolheModelo = computed(
    () =>
      this.opcoes.value()?.cursos.find((x) => x.idioma === this.idiomaEscolhido())?.modeloId ===
      null,
  );
  protected readonly comResponsavel = computed(() => this.responsavelId() !== null);

  protected readonly colunas: Coluna<AlunoParaContrato>[] = [
    { id: 'codigo', rotulo: 'pessoas.codigo', valor: (x) => x.codigo },
    { id: 'nome', rotulo: 'pessoas.nome', valor: (x) => x.nome },
    { id: 'idiomas', rotulo: 'alunos.idiomas', valor: (x) => x.idiomas || '–' },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];

  constructor() {
    const c = this.form.controls;
    effect(() => {
      if (this.opcoes.hasValue()) this.iniciar(this.opcoes.value());
    });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.previa.set(null));
    // A campanha acompanha o ano enquanto ninguém escreve outra.
    c.ano.valueChanges.pipe(takeUntilDestroyed()).subscribe((ano) => {
      if (!c.campanha.dirty) c.campanha.setValue(this.campanha(ano));
    });
    c.idioma.valueChanges.pipe(takeUntilDestroyed()).subscribe((idioma) => {
      const curso = this.opcoes.value()?.cursos.find((x) => x.idioma === idioma);
      c.modeloId.setValue(curso?.modeloId ?? null);
    });
    c.modeloId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const m = this.opcoes.value()?.modelos.find((x) => x.id === id);
      // O desconto e o valor do livro começam vazios: são decididos em cada contrato.
      if (m) c.condicoes.reset(paraCampos(m.condicoes));
    });
    // A mensalidade é fixa: aparece, mas só a direção muda, em Configurações.
    c.condicoes.controls.parcela.disable();
    c.responsavelId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const o = this.opcoes.value();
      if (!o) return;
      // O CPF e o RG são de uma pessoa: trocou o responsável, os do anterior não servem.
      const dele = id !== null && id === o.pessoa.responsavelId;
      c.responsavelCpf.setValue(dele ? mascarar('cpf', o.pessoa.responsavelCpf) : '');
      c.responsavelRg.setValue(dele ? o.pessoa.responsavelRg : '');
    });
  }

  private readonly campanha = (ano: number) => `CAMPANHA DE MATRÍCULAS ${ano}`;

  private iniciar(o: OpcoesContrato): void {
    const c = this.form.controls;
    const pedido = Number(this.ano());
    const ano = o.anos.includes(pedido) ? pedido : o.anos[0];
    const curso = o.cursos.find((x) => x.idioma === this.idioma()) ?? o.cursos.at(0);
    const modelo = o.modelos.find((m) => m.id === curso?.modeloId);
    const p = o.pessoa;
    // Quem assina precisa ter CPF.
    const exigido = [Validators.required, validaCpf];
    c.cpf.setValidators(o.aluno.menor ? validaCpf : exigido);
    c.responsavelCpf.setValidators(o.aluno.menor ? exigido : validaCpf);
    this.form.reset({
      ...p,
      cpf: mascarar('cpf', p.cpf),
      cep: mascarar('cep', p.cep),
      residencial: mascarar('telefone', p.residencial),
      celular: mascarar('telefone', p.celular),
      referencia1: mascarar('telefone', p.referencia1),
      referencia2: mascarar('telefone', p.referencia2),
      responsavelCpf: mascarar('cpf', p.responsavelCpf),
      tipo: o.aberta === ano && (o.renovacao || pedido === ano) ? 'REMATRICULA' : 'MATRICULA',
      ano,
      idioma: curso?.idioma ?? '',
      campanha: this.campanha(ano),
      modeloId: curso?.modeloId ?? null,
      ...(modelo && { condicoes: paraCampos(modelo.condicoes) }),
    });
  }

  private pedido(): PedidoContrato {
    const { tipo, ano, idioma, campanha, modeloId, condicoes: _, ...p } = this.form.getRawValue();
    return {
      alunoId: Number(this.aluno()),
      tipo,
      ano,
      idioma,
      campanha,
      modeloId,
      condicoes: lerCondicoes(this.form.controls.condicoes),
      pessoa: {
        ...p,
        cpf: soDigitos(p.cpf),
        cep: soDigitos(p.cep),
        residencial: soDigitos(p.residencial),
        celular: soDigitos(p.celular),
        referencia1: soDigitos(p.referencia1),
        referencia2: soDigitos(p.referencia2),
        responsavelCpf: soDigitos(p.responsavelCpf),
      },
    };
  }

  protected async conferir(): Promise<void> {
    if (this.ocupado() || !conferir(this.form)) return;
    await this.executar(async () => {
      this.previa.set(await this.servico.previa(this.pedido()));
      // Espera a folha aparecer para levar a pessoa até ela.
      setTimeout(() => {
        const e = this.folha()?.nativeElement as HTMLElement | undefined;
        e?.focus({ preventScroll: true });
        e?.scrollIntoView({ block: 'start' });
      });
    });
  }
  protected async emitir(): Promise<void> {
    if (this.ocupado() || !this.previa()) return;
    await this.executar(async () => {
      const c = await this.servico.emitir(this.pedido());
      this.form.markAsPristine();
      this.avisos.sucesso('matriculas.pronto');
      await this.router.navigate(['/matriculas', c.id], { replaceUrl: true });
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
  protected genero(g: string): string {
    return g ? this.t.translate(`pessoas.genero_${g}`) : '–';
  }
  protected recarregar(): void {
    this.alunos.reload();
    this.opcoes.reload();
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
