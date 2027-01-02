import { PaginaConfiguracao } from '../app/features/configuracoes/modelos';
import {
  Condicoes,
  ContratoAberto,
  ContratoResumo,
  OpcoesContrato,
  PainelMatriculas,
  PedidoContrato,
} from '../app/features/matriculas/modelos';
import {
  contratoInicial,
  desconhecidos,
  linhas,
  preencher,
} from '../app/features/matriculas/texto-contrato';
import { lerReais, reais } from '../app/shared/dinheiro';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';

let b: Banco;
const chamar = <T = ContratoAberto>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const CPF = '11144477735';
const ANO = 2027;
const adulto = () => b.alunos.find((a) => a.id === 3)!;
/** O que a tela manda: o que o sistema sugeriu, com os CPFs completados. */
function pedido(x: Partial<PedidoContrato> = {}, condicoes: Partial<Condicoes> = {}) {
  const alunoId = x.alunoId ?? 3;
  const o = chamar<OpcoesContrato>('GET', `matriculas/opcoes/${alunoId}`);
  const modelo = o.modelos.find((m) => m.id === o.cursos[0].modeloId) ?? o.modelos[0];
  return {
    alunoId,
    idioma: o.cursos[0].idioma,
    tipo: 'MATRICULA',
    ano: ANO,
    campanha: 'CAMPANHA DE MATRÍCULAS 2027',
    pessoa: {
      ...o.pessoa,
      cpf: CPF,
      responsavelCpf: o.pessoa.responsavelId === null ? '' : CPF,
    },
    modeloId: null,
    condicoes: { ...modelo.condicoes, desconto: 3000, material: 63990, ...condicoes },
    ...x,
  } satisfies PedidoContrato;
}
const emitir = (x: Partial<PedidoContrato> = {}, c: Partial<Condicoes> = {}) =>
  chamar('POST', 'matriculas', pedido(x, c));
const painel = () => chamar<PainelMatriculas>('GET', 'matriculas');

describe('matrícula e rematrícula com contrato', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-03-10T18:00:00'));
    b = bancoDeExemplos();
    b.configuracao.seguranca.senhaValidade = 0;
    b.contratos = [];
    entrar('secretaria');
  });
  afterEach(() => vi.useRealTimers());

  it('preenche o contrato da escola sozinho, com a conta dos valores', () => {
    const c = emitir({}, { parcelas: 10, desconto: 5000, material: 70000 });
    expect(c).toMatchObject({ numero: '0001/2027', situacao: 'EMITIDO', data: '2027-03-10' });
    expect(c.quadro).toContain('R$ 1.999,00');
    expect(c.quadro).toContain('10 parcelas');
    expect(c.quadro).toContain('R$ 149,90');
    expect(c.texto).toContain('R$ 700,00');
    expect(`${c.quadro}${c.texto}`).not.toMatch(/\[[A-ZÀ-Ú][^\]]*\]/);
    expect(c.empresa).toMatchObject({ razaoSocial: 'CCA IDIOMAS EIRELI', cnpj: '27044500000181' });
  });
  it('a prévia não numera nem guarda nada', () => {
    const c = chamar('POST', 'matriculas/previa', pedido());
    expect(c).toMatchObject({ id: null, numero: null });
    expect(b.contratos).toEqual([]);
  });
  it('contrato emitido não muda quando o cadastro ou o modelo mudam', () => {
    const c = emitir();
    const nome = c.pessoa.nome;
    adulto().nome = 'Outro Nome';
    b.configuracao.contrato.texto = 'Outro texto';
    expect(chamar('GET', `matriculas/${c.id}`)).toMatchObject({
      texto: c.texto,
      pessoa: { nome },
    });
  });
  it('um contrato válido por curso e ano; cancelado libera, sem repetir o número', () => {
    const c = emitir();
    expect(falha(() => emitir())).toBe('contrato_repetido');
    expect(emitir({ ano: ANO + 1 }).numero).toBe('0002/2027');
    expect(falha(() => chamar('POST', `matriculas/${c.id}/cancelamento`, { motivo: ' ' }))).toBe(
      'dados_invalidos',
    );
    chamar('POST', `matriculas/${c.id}/cancelamento`, { motivo: 'Turma errada' });
    expect(
      falha(() =>
        chamar('PUT', `matriculas/${c.id}/assinatura`, { data: '2027-03-10', anexoIds: [] }),
      ),
    ).toBe('contrato_cancelado');
    expect(emitir().numero).toBe('0003/2027');
  });
  it('quem assina precisa de CPF: responsável do menor, ou o próprio adulto', () => {
    const p = pedido();
    const enviar = (pessoa: Partial<PedidoContrato['pessoa']>) =>
      falha(() =>
        chamar('POST', 'matriculas/previa', { ...p, pessoa: { ...p.pessoa, ...pessoa } }),
      );
    adulto().nascimento = '2015-01-01';
    expect(enviar({ responsavelId: null })).toBe('responsavel_obrigatorio');
    expect(enviar({ responsavelCpf: '' })).toBe('dados_invalidos');
    expect(enviar({ responsavelCpf: '11111111111' })).toBe('dados_invalidos');
    expect(enviar({ responsavelId: 9999 })).toBe('dados_invalidos');
    expect(enviar({ cpf: '' })).toBe('aceitou');
    adulto().nascimento = '1990-01-01';
    expect(enviar({ cpf: '' })).toBe('dados_invalidos');
    expect(enviar({ responsavelId: null, responsavelCpf: '' })).toBe('aceitou');
  });
  it('recusa valores que não fecham', () => {
    for (const x of [
      { desconto: 19990 },
      { parcelas: 0 },
      { dia: 32 },
      { material: -1 },
      { desconto: 10.5 },
    ])
      expect(
        falha(() => emitir({}, x)),
        JSON.stringify(x),
      ).toBe('dados_invalidos');
    expect(falha(() => emitir({ ano: 2020 }))).toBe('dados_invalidos');
    expect(falha(() => emitir({ idioma: 'Klingon' }))).toBe('dados_invalidos');
  });
  it('rematrícula só com o período aberto, e a direção é quem abre', () => {
    const periodo = { ano: ANO + 1, inicio: '2027-03-01', fim: '2027-03-31' };
    expect(falha(() => chamar('PUT', 'matriculas/periodo', periodo))).toBe('sem_permissao');
    b.rematriculas = [];
    const renovar = () => emitir({ tipo: 'REMATRICULA', ano: ANO + 1 });
    expect(falha(renovar)).toBe('rematricula_fechada');
    entrar('direcao');
    expect(
      falha(() => chamar('PUT', 'matriculas/periodo', { ...periodo, fim: '2027-02-01' })),
    ).toBe('dados_invalidos');
    chamar('PUT', 'matriculas/periodo', periodo);
    entrar('secretaria');
    const situacao = () => painel().periodo!.alunos.find((x) => x.alunoId === 3)!.situacao;
    expect(situacao()).toBe('FALTA');
    const c = renovar();
    expect(situacao()).toBe('EMITIDO');
    chamar('PUT', `matriculas/${c.id}/assinatura`, { data: '2027-03-10', anexoIds: [] });
    expect(situacao()).toBe('ASSINADO');
    vi.setSystemTime(new Date('2027-04-01T12:00:00'));
    entrar('secretaria');
    expect(painel().periodo!.aberto).toBe(false);
    expect(falha(() => emitir({ alunoId: 2, tipo: 'REMATRICULA', ano: ANO + 1 }))).toBe(
      'rematricula_fechada',
    );
  });
  it('matrícula nova para o ano não entra na lista de quem falta renovar', () => {
    emitir({ ano: ANO + 1 });
    expect(painel().periodo!.alunos.some((x) => x.alunoId === 3)).toBe(false);
  });
  it('a assinatura não vem antes do contrato nem do futuro, e a cópia é PDF ou imagem', () => {
    const c = emitir();
    const anexar = (nome: string) => {
      const id = b.arquivos.length + 100;
      const por = b.usuarios.find((x) => x.email.startsWith('secretaria'))!.email;
      b.arquivos.push({ id, nome, tamanho: 10, conteudo: '', por, em: new Date().toISOString() });
      return id;
    };
    const assinar = (data: string, anexoIds: number[] = []) =>
      falha(() => chamar('PUT', `matriculas/${c.id}/assinatura`, { data, anexoIds }));
    expect(assinar('2027-03-09')).toBe('dados_invalidos');
    expect(assinar('2027-03-11')).toBe('dados_invalidos');
    expect(assinar('2027-03-10', [anexar('contrato.docx')])).toBe('dados_invalidos');
    const pdf = anexar('contrato.pdf');
    expect(assinar('2027-03-10', [pdf])).toBe('aceitou');
    const [r] = chamar<ContratoResumo[]>('GET', 'matriculas/aluno/3');
    expect(r).toMatchObject({ situacao: 'ASSINADO', comCopia: true });
    entrar('professor');
    expect(falha(() => chamar('GET', `arquivos/${pdf}`))).not.toBe('aceitou');
  });
  it('a renovação já vem com os dados do contrato anterior', () => {
    const p = pedido();
    chamar('POST', 'matriculas', { ...p, pessoa: { ...p.pessoa, rg: '1234', orgao: 'SSP' } });
    const o = chamar<OpcoesContrato>('GET', 'matriculas/opcoes/3');
    expect(o).toMatchObject({ renovacao: true, pessoa: { rg: '1234', orgao: 'SSP' } });
  });
  it('a mensalidade é a do modelo do livro, e só o desconto muda no contrato', () => {
    const comLivro = (nome: string) => {
      adulto().percursos.find((p) => p.situacao === 'EM_CURSO')!.livroId = b.livros.find(
        (l) => l.nome === nome,
      )!.id;
      b.contratos = [];
      const c = emitir({}, { parcela: 1, desconto: 4000 } as Partial<Condicoes>);
      return [c.condicoes.parcela, c.condicoes.desconto];
    };
    for (const nome of ['Interchange Intro', 'Passages 2', 'Global Changer Starter'])
      expect(comLivro(nome), nome).toEqual([19990, 4000]);
    expect(comLivro('Espacio Joven A1')).toEqual([19990, 4000]);
    expect(comLivro('Guess What III')).toEqual([17990, 4000]);
    expect(comLivro('Pippa and Pop II')).toEqual([17990, 4000]);
  });
  it('o valor do livro é de cada contrato, e não do modelo', () => {
    const o = chamar<OpcoesContrato>('GET', 'matriculas/opcoes/3');
    expect(o.modelos.every((m) => !('material' in m.condicoes))).toBe(true);
    expect(falha(() => emitir({}, { material: undefined }))).toBe('dados_invalidos');
    expect(emitir({}, { material: 25050 }).texto).toContain('R$ 250,50');
  });
  it('coleção nova pede o modelo; Pippa and Pop já está no segundo', () => {
    const livro = b.livros.find(
      (l) => l.id === adulto().percursos.find((p) => p.situacao === 'EM_CURSO')!.livroId,
    )!;
    livro.colecao = 'Coleção nova';
    expect(falha(() => emitir())).toBe('dados_invalidos');
    expect(emitir({ modeloId: 2 }).condicoes.parcela).toBe(17990);
    b.contratos = [];
    livro.colecao = ' pippa and pop ';
    // Com a coleção em um modelo, a escolha não vale.
    expect(emitir({ modeloId: 1 }).condicoes.parcela).toBe(17990);
  });
  it('a direção muda a mensalidade de um modelo, sem coleção repetida', () => {
    entrar('direcao');
    const c = structuredClone(b.configuracao.contrato);
    c.modelos[1].condicoes.parcela = 18990;
    chamar('PUT', 'configuracoes/contrato', c);
    expect(b.configuracao.contrato.modelos.map((m) => m.condicoes.parcela)).toEqual([19990, 18990]);
    expect(b.mudancas.at(-1)!.mudancas).toEqual([
      expect.objectContaining({ campo: 'contrato.parcela', de: 'R$ 179,90', para: 'R$ 189,90' }),
    ]);
    c.modelos[1].colecoes.push('Interchange');
    expect(falha(() => chamar('PUT', 'configuracoes/contrato', c))).toBe('dados_invalidos');
  });
  it('acima do limite de desconto, só a direção emite', () => {
    entrar('direcao');
    const regra = chamar<PaginaConfiguracao>('GET', 'configuracoes').contrato;
    expect(regra.descontoMaximo).toBeNull();
    const limitar = (descontoMaximo: number | null) =>
      chamar<PaginaConfiguracao>('PUT', 'configuracoes/contrato', { ...regra, descontoMaximo });
    expect(falha(() => limitar(-1))).toBe('dados_invalidos');
    expect(limitar(3000).historico.contrato[0].mudancas).toEqual([
      { campo: 'contrato.descontoMaximo', de: '', para: 'R$ 30,00' },
    ]);
    entrar('secretaria');
    const p = pedido();
    const com = (desconto: number) => ({ ...p, condicoes: { ...p.condicoes, desconto } });
    for (const rota of ['matriculas', 'matriculas/previa'])
      expect(falha(() => chamar('POST', rota, com(3001)))).toBe('desconto_acima');
    expect(falha(() => chamar('POST', 'matriculas/previa', com(3000)))).toBe('aceitou');
    entrar('direcao');
    expect(falha(() => chamar('POST', 'matriculas', com(3001)))).toBe('aceitou');
  });

  it('a direção muda o texto, sem campo que o sistema não conhece', () => {
    const atual = b.configuracao.contrato;
    const gravar = (x: object) =>
      falha(() => chamar('PUT', 'configuracoes/contrato', { ...atual, ...x }));
    expect(gravar({ texto: 'Oi' })).toBe('sem_permissao');
    entrar('direcao');
    expect(gravar({ texto: 'Oi [Alunno]' })).toBe('campo_desconhecido');
    expect(gravar({ texto: 'Olá, [Aluno]!' })).toBe('aceitou');
    expect(emitir().texto).toBe(`Olá, ${adulto().nome}!`);
  });
  it('quem já usava a demonstração ganha contratos sem perder o resto', () => {
    const velho = JSON.parse(JSON.stringify(b)) as Banco;
    velho.versao = 26;
    delete (velho as Partial<Banco>).contratos;
    delete (velho as Partial<Banco>).rematriculas;
    delete (velho.configuracao as Partial<Banco['configuracao']>).contrato;
    const novo = migrar(velho)!;
    expect(novo.versao).toBe(VERSAO_BANCO);
    expect(novo.contratos.length).toBeGreaterThan(0);
    expect(novo.alunos).toHaveLength(b.alunos.length);
    expect(novo.configuracao.contrato.texto).toBe(contratoInicial().texto);
  });
});

describe('texto do contrato', () => {
  it('o modelo inicial só usa campos conhecidos e tem todas as cláusulas', () => {
    const { quadro, texto } = contratoInicial();
    expect(desconhecidos(quadro + texto)).toEqual([]);
    const numeros = linhas(texto).flatMap((l) =>
      /^\d+\.\d/.test(l.partes[0]?.texto ?? '') ? [l.partes[0].texto.match(/^[\d.]+/)![0]] : [],
    );
    expect(numeros).toHaveLength(32);
    expect(numeros[0]).toBe('1.1');
    expect(numeros.at(-1)).toBe('13.3');
  });
  it('nome interno do JavaScript entre colchetes é só um campo desconhecido', () => {
    expect(desconhecidos('[constructor] [toString] [Aluno]')).toEqual(['constructor', 'toString']);
  });
  it('o que a pessoa digita não vira outro campo', () => {
    b = bancoDeExemplos();
    const c = { ...b.contratos[0], pessoa: { ...b.contratos[0].pessoa, nome: 'Ana [Curso]' } };
    expect(preencher('Eu, [Aluno].', c)).toBe('Eu, Ana [Curso].');
  });
  it('lê e escreve valores em reais', () => {
    expect([lerReais('1.350,00'), lerReais('169'), lerReais('30,9'), lerReais('abc')]).toEqual([
      135000,
      16900,
      3090,
      null,
    ]);
    expect(reais(239880)).toBe('2.398,80');
  });
});
