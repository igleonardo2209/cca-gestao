import { Banco, bancoDeExemplos, migrar, VERSAO_BANCO } from './dados';
import { provasDe } from './regras-turma';
import { comTurmasDeTeste } from './turmas-de-teste';

const NOMES = ['Libro de ejercicios', 'Participação'];

/** Devolve o Espacio Joven à versão 36: libro e participação com metade do resto cada um. */
function comoEra(b: Banco): void {
  for (const x of [...b.livros.map((l) => l.ativo), ...b.turmas.map((t) => t.avaliacao)])
    if (x?.porProva)
      for (const l of x.porProva) l[2].pontos = l[3].pontos = (l[2].pontos! + l[3].pontos!) / 2;
  for (const a of b.avaliacoes.filter((x) => NOMES.includes(x.criterio))) {
    const t = b.turmas.find((x) => x.id === a.turmaId)!;
    const linha = t.avaliacao?.porProva?.[provasDe(t).indexOf(a.prova)];
    if (!linha) continue;
    const novo = linha[3].pontos!;
    for (const n of b.notas.filter((y) => y.avaliacaoId === a.id))
      for (const v of n.tentativas) v.valor = v.valor === a.maximo ? novo : v.valor;
    a.maximo = novo;
  }
  b.versao = 36;
}

describe('novos critérios dos livros de espanhol', () => {
  let b: Banco;
  const turma = (nome: string) => b.turmas.find((t) => t.nome === nome)!;
  const linhas = (nome: string) =>
    turma(nome).avaliacao!.porProva!.map((l) => l.map((v) => v.pontos));
  beforeEach(() => {
    b = bancoDeExemplos();
    comTurmasDeTeste(b);
    comoEra(b);
  });

  it('livro e turma de teste passam à tabela nova, com as notas dentro do valor', () => {
    expect(linhas('Teste Espacio Joven A1')[0]).toEqual([58, 20, 11, 11]);
    b = migrar(b)!;
    expect(b.versao).toBe(VERSAO_BANCO);
    const novo = bancoDeExemplos();
    for (const id of [9, 14, 15, 16, 17]) {
      const [antes, depois] = [novo, b].map((x) => x.livros.find((l) => l.id === id)!);
      expect(depois.ativo!.porProva).toEqual(antes.ativo!.porProva);
      expect(depois.ativo!.versao).toBe(antes.ativo!.versao + 1);
      const t = turma(`Teste ${depois.nome}`);
      expect(t.avaliacao!.porProva).toEqual(antes.ativo!.porProva);
      const provas = provasDe(t);
      const delas = b.avaliacoes.filter((a) => a.turmaId === t.id);
      expect(delas.length).toBeGreaterThan(0);
      for (const a of delas) {
        const i = t.avaliacao!.criterios.findIndex((c) => c.nome === a.criterio);
        expect(a.maximo).toBe(t.avaliacao!.porProva![provas.indexOf(a.prova)][i].pontos);
        for (const n of b.notas.filter((x) => x.avaliacaoId === a.id))
          for (const v of n.tentativas) expect(v.valor).toBeLessThanOrEqual(a.maximo);
      }
    }
  });
  it('unidade com nota lançada por alguém fica como estava; as outras mudam', () => {
    const t = turma('Teste Espacio Joven A1');
    t.nome = 'Barcelona';
    const antes = structuredClone(b.notas);
    b = migrar(b)!;
    // Todas as unidades desta turma têm nota de participação.
    expect(linhas('Barcelona')[0]).toEqual([58, 20, 11, 11]);
    const dela = new Set(b.avaliacoes.filter((a) => a.turmaId === t.id).map((a) => a.id));
    const notas = (x: typeof antes) => x.filter((n) => dela.has(n.avaliacaoId));
    expect(notas(b.notas)).toEqual(notas(antes));
  });
  it('unidade sem nota muda, mesmo com outras já lançadas', () => {
    const t = turma('Teste Espacio Joven B1.1');
    t.nome = 'Chile';
    b = migrar(b)!;
    expect(linhas('Chile')[0]).toEqual([43, 20, 18.5, 18.5]);
    expect(linhas('Chile')[5]).toEqual([65, 20, 8, 7]);
  });
  it('não mexe no livro que a escola mudou nem em notas finalizadas', () => {
    const livro = b.livros.find((l) => l.id === 9)!;
    livro.ativo!.porProva![0][0].pontos = 60;
    const t = turma('Teste Espacio Joven A2.1');
    t.fechamento.finalizada = { em: '2026-12-30T12:00:00.000Z', por: 'x' };
    const antes = structuredClone([livro.ativo, t.avaliacao]);
    b = migrar(b)!;
    expect([b.livros.find((l) => l.id === 9)!.ativo, turma(t.nome).avaliacao]).toEqual(antes);
  });
});
