import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PainelProximoLivro, PedidoDeLivro } from '../app/features/proximo-livro/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos, bancoInicial, migrar, VERSAO_BANCO } from './dados';
import type { TurmaGravada } from './turmas';

// Os mesmos casos de ProximoLivroTest.java.
let b: Banco;
let t: TurmaGravada;
let ids: number[];
const chamar = <T = PainelProximoLivro>(
  metodo: string,
  url = 'proximo-livro',
  corpo: unknown = null,
) => responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (f: () => unknown): string => {
  try {
    f();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const fez = (ate: number) => {
  const aulas = b.aulas.filter((a) => a.turmaId === t.id && a.ciclo === t.ciclo);
  aulas.forEach((a, n) => (a.paginas = n ? null : { de: 1, ate }));
};
const noLivro = (nome: string) => {
  const l = b.livros.find((x) => x.nome === nome)!;
  l.paginas = 100;
  t.livroId = l.id;
  return l.id;
};
const PAGO = () => ({ valor: 18990, pagador: ' Mãe ', forma: 'PIX', data: hojeIso() });
const pedir = (alunoId: number, livroId: number, pagamento: object = PAGO()) =>
  chamar('POST', 'proximo-livro', { alunoId, livroId, pagamento });
const faltam = (p = chamar('GET')) =>
  p.pedidos.filter((x) => !x.compra && x.turmaId === t.id).map((x) => x.alunoId);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-03-10T14:10:00'), toFake: ['Date'] });
  b = bancoDeExemplos();
  t = b.turmas.find((x) => x.id === 1)!;
  noLivro('Interchange 2');
  ids = t.vinculos.filter((v) => !v.fim).map((v) => v.alunoId);
  entrar('secretaria');
});
// Sem isto, o arquivo que roda em seguida fica com o relógio parado.
afterEach(() => vi.useRealTimers());

it('a turma entra com 80%, e cada aluno já vem com o livro seguinte', () => {
  fez(79);
  expect(faltam()).toEqual([]);
  fez(80);
  const p = chamar('GET').pedidos.filter((x) => x.turmaId === t.id);
  expect(p.map((x) => x.alunoId).sort()).toEqual([...ids].sort());
  expect(p[0]).toMatchObject({
    livro: 'Interchange 3',
    livroAtual: 'Interchange 2',
    percentual: 80,
    compra: null,
  });
  b.alunos.find((a) => a.id === ids[0])!.situacao = 'INATIVO';
  expect(faltam()).not.toContain(ids[0]);
});

it('pagar passa para solicitado; corrigir e desfazer', () => {
  fez(90);
  const proximo = b.livros.find((l) => l.nome === 'Interchange 3')!.id;
  const p = pedir(ids[0], proximo);
  expect(faltam(p)).not.toContain(ids[0]);
  const compra = p.pedidos.find((x) => x.compra)!.compra!;
  expect(compra).toMatchObject({ ...PAGO(), pagador: 'Mãe', livroId: proximo });
  expect(falha(() => pedir(ids[0], proximo))).toBe('livro_ja_solicitado');
  expect(chamar<PedidoDeLivro[]>('GET', `proximo-livro/aluno/${ids[0]}`)).toHaveLength(1);
  const um = `proximo-livro/${compra.id}`;
  chamar('PUT', um, {
    livroId: proximo,
    pagamento: { ...PAGO(), valor: 0, forma: 'DINHEIRO' },
  });
  expect(b.pedidosLivros.at(-1)!.pagamento).toMatchObject({ valor: 0, forma: 'DINHEIRO' });
  const campos = b.auditoria.at(-1)!.campos;
  expect(campos).toEqual([{ campo: 'pagamento', de: null, para: null, oculto: true }]);
  expect(faltam(chamar('DELETE', um))).toContain(ids[0]);
  expect(falha(() => chamar('DELETE', um))).toBe('nao_encontrado');
});

it('recusa livro errado e pagamento incompleto', () => {
  fez(90);
  const proximo = b.livros.find((l) => l.nome === 'Interchange 3')!.id;
  const espanhol = b.livros.find((l) => l.idioma === 'Espanhol')!.id;
  for (const livro of [espanhol, t.livroId, 999])
    expect(falha(() => pedir(ids[0], livro))).toBe('dados_invalidos');
  for (const errado of [
    { valor: -1 },
    { valor: 1.5 },
    { valor: 1_000_001 },
    { pagador: ' ' },
    { pagador: 'x'.repeat(121) },
    { forma: 'CHEQUE' },
    { data: '' },
    { data: somarDias(hojeIso(), 1) },
  ])
    expect(falha(() => pedir(ids[0], proximo, { ...PAGO(), ...errado }))).toBe('dados_invalidos');
  expect(b.pedidosLivros.some((p) => p.pagamento)).toBe(false);
});

it('só secretaria, direção e administrador', () => {
  for (const conta of ['professor', 'coordenacao']) {
    entrar(conta);
    expect(falha(() => chamar('GET'))).toBe('sem_permissao');
  }
  entrar('direcao');
  expect(falha(() => chamar('GET'))).toBe('aceitou');
});

it('é o mesmo pedido da folha do gerador', () => {
  fez(90);
  const proximo = b.livros.find((l) => l.nome === 'Interchange 3')!.id;
  const folha = { alunoId: ids[0], livroId: proximo, chegada: '', entrega: '' };
  const antes = b.pedidosLivros.length;
  chamar('POST', 'gerador/livros', folha);
  expect(faltam()).toContain(ids[0]);
  pedir(ids[0], proximo);
  expect(b.pedidosLivros).toHaveLength(antes + 1);
  const { id } = b.pedidosLivros.at(-1)!;
  expect(falha(() => chamar('DELETE', `gerador/livros/${id}`))).toBe('livro_pago');
  const outro = { ...folha, alunoId: ids[1] };
  expect(falha(() => chamar('PUT', `gerador/livros/${id}`, outro))).toBe('livro_pago');
  const r = chamar('PUT', `gerador/livros/${id}`, { ...folha, chegada: hojeIso() });
  expect(JSON.stringify(r)).not.toContain('18990');
  expect(falha(() => chamar('DELETE', `proximo-livro/${id}`))).toBe('livro_chegou');
});

it('quem não pediu continua na lista depois que a turma troca de livro', () => {
  const novo = b.livros.find((l) => l.nome === 'Interchange 3')!.id;
  t.anteriores.push({ ...t.anteriores[0], ciclo: t.ciclo, livroId: t.livroId });
  t.ciclo++;
  t.cicloInicio = hojeIso();
  t.livroId = novo;
  expect(faltam().sort()).toEqual([...ids].sort());
  expect(faltam(pedir(ids[0], novo))).not.toContain(ids[0]);
});

it('o último livro do curso não pede outro; o de criança deixa escolher', () => {
  noLivro('Passages 2');
  fez(95);
  expect(faltam()).toEqual([]);
  const infantil = noLivro('Pippa and Pop III');
  b.livros.find((l) => l.id === infantil)!.proximoId = null;
  const linha = chamar('GET').pedidos.find((p) => p.alunoId === ids[0])!;
  expect(linha).toMatchObject({ livroId: null, livro: '' });
  expect(falha(() => pedir(ids[0], infantil))).toBe('dados_invalidos');
  expect(faltam(pedir(ids[0], 1))).not.toContain(ids[0]);
});

it('quem fez nivelamento pode levar outro livro do mesmo idioma', () => {
  fez(90);
  const id = (nome: string) => b.livros.find((l) => l.nome === nome)!.id;
  const nomes = chamar<{ nome: string }[]>('GET', 'proximo-livro/livros').map((l) => l.nome);
  expect(nomes).toEqual(expect.arrayContaining(['Interchange Intro', 'Espacio Joven A1']));
  expect(nomes).not.toContain('Livro a definir');
  const p = pedir(ids[0], id('Passages 1'));
  expect(faltam(p)).not.toContain(ids[0]);
  const um = `proximo-livro/${p.pedidos.find((x) => x.compra)!.compra!.id}`;
  const trocar = (nome: string) => chamar('PUT', um, { livroId: id(nome), pagamento: PAGO() });
  expect(trocar('Passages 2').pedidos.find((x) => x.compra)!.livro).toBe('Passages 2');
  for (const nome of ['Interchange 2', 'Espacio Joven A1'])
    expect(falha(() => trocar(nome))).toBe('dados_invalidos');
  b.pedidosLivros.at(-1)!.chegada = hojeIso();
  expect(falha(() => trocar('Interchange 3'))).toBe('livro_chegou');
  expect(falha(() => trocar('Passages 2'))).toBe('aceitou');
});

it('avisa dos livros em uso sem o total de páginas', () => {
  b.livros.find((l) => l.id === t.livroId)!.paginas = null;
  expect(chamar('GET').semTotal.map((l) => l.nome)).toContain('Interchange 2');
});

it('anonimizar quem pagou tira o nome do pedido dos outros', () => {
  fez(90);
  const proximo = b.livros.find((l) => l.nome === 'Interchange 3')!.id;
  const a = b.alunos.find((x) => x.id === ids[0])!;
  const { nome } = a;
  pedir(a.id, proximo);
  pedir(ids[1], proximo, { ...PAGO(), pagador: nome });
  for (const x of b.turmas) for (const v of x.vinculos) if (v.alunoId === a.id) v.fim ??= hojeIso();
  a.situacao = 'INATIVO';
  entrar('direcao');
  chamar('POST', 'lgpd/anonimizacao', {
    tipo: 'alunos',
    id: a.id,
    senha: 'demo-cca-2027',
    palavra: 'ANONIMIZAR',
  });
  const pagos = b.pedidosLivros.filter((p) => p.pagamento);
  expect(pagos.map((p) => p.alunoId)).toEqual([ids[1]]);
  expect(JSON.stringify(pagos)).not.toContain(nome);
});

it('no link da equipe todo livro tem 150 páginas de teste, e três turmas já estão na lista', () => {
  b = bancoInicial();
  entrar('secretaria');
  const p = chamar('GET');
  expect(p.semTotal).toEqual([]);
  expect(p.pedidos).toHaveLength(15);
  expect(new Set(b.livros.map((l) => l.paginas))).toEqual(new Set([150, null]));
});

it('quem já usava ganha o cartão no dashboard, só se puder ver', () => {
  const velho = { ...b, versao: 42 };
  for (const u of velho.usuarios) u.painel = { ...u.painel, itens: [] } as never;
  const novo = migrar(velho)!;
  expect(novo.versao).toBe(VERSAO_BANCO);
  const tem = (cargo: string) =>
    novo.usuarios.find((u) => u.cargo === cargo)!.painel!.itens.map((i) => i.id);
  expect(tem('SECRETARIA')).toContain('proximo_livro');
  expect(tem('PROFESSOR')).not.toContain('proximo_livro');
});
