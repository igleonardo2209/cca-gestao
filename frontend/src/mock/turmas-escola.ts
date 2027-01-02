import { LIVRO_A_DEFINIR } from '../app/features/materiais/modelos';
import type { Livro } from '../app/features/materiais/modelos';
import type { Banco, ColaboradorGravado } from './dados';
import { FECHAMENTO_VAZIO } from './turmas';

/**
 * Turmas e professores da escola, como estão no gerador de documentos dela.
 * O arquivo não traz livro, horário nem alunos: ficam para a secretaria completar.
 */
const ESCOLA = [
  {
    professor: 'Amanda',
    idioma: 'Inglês',
    turmas: [
      '❄️ NEVADA',
      '🇳🇴 NORUEGA',
      '🇸🇬 SINGAPORE',
      '🏝️ IBIZA',
      '🇫🇷 FRANCE',
      '🇩🇪 GERMANY',
      '🇨🇦 CANADA',
      '🇹🇭 THAILAND',
      '🗼 TOKYO',
      '🇺🇸 UNITED STATES',
      '🇲🇹 MALTA',
      '🐻‍❄️ ALASKA',
      '🎢 ORLANDO',
    ],
  },
  {
    professor: 'Ana Clara',
    idioma: 'Inglês',
    turmas: ['🌺 FLORIDA', '🧱 BROOKLYN', '🦁 MARTIGNY', '🇰🇷 KOREA', '🇮🇪 IRELAND'],
  },
  {
    professor: 'Bia',
    idioma: 'Inglês',
    turmas: [
      '🗽 NEW YORK',
      '🔱 QUEBEC',
      '🏴󠁧󠁢󠁳󠁣󠁴󠁿 SCOTLAND',
      '🇳🇱 NETHERLANDS',
      '🐦‍🔥 PHOENIX',
      '🇧🇷 BRAZIL',
      '🇵🇭 PHILIPPINES',
      '🇹🇼 TAIWAN',
      '🏴󠁧󠁢󠁥󠁮󠁧󠁿 LIVERPOOL',
    ],
  },
  {
    professor: 'Melissa',
    idioma: 'Inglês',
    turmas: [
      '🏖️ MIAMI',
      '🦉 TORONTO',
      '🌉 SYDNEY',
      '☀️ SAN DIEGO',
      '🏙️ DUBAI',
      '🥐 PARIS',
      '🐻 CHICAGO',
      '🇯🇵 JAPAN',
      '🇦🇺 AUSTRALIA',
      '🇹🇿 ZANZIBAR',
      '👠 MILAN',
      '🇳🇬 NIGERIA',
      '🇪🇪 ESTONIA',
      '🐝 MANCHESTER',
      '🇬🇧 LONDON',
      '🤠 DALLAS',
    ],
  },
  { professor: 'Deusene', idioma: 'Espanhol', turmas: ['🇲🇽 MÉXICO', '🏰 BARCELONA', '🇨🇱 CHILE'] },
];

/** O livro é obrigatório na turma. Este marca o que falta escolher e não aparece para turmas novas. */
const livroADefinir = (id: number, idioma: string): Livro => ({
  id,
  nome: LIVRO_A_DEFINIR,
  colecao: LIVRO_A_DEFINIR,
  idioma,
  nivel: null,
  publico: 'GERAL',
  editora: '',
  descricao: '',
  paginas: null,
  proximoId: null,
  disponivel: false,
  ativo: null,
  rascunho: null,
});

/** Inclui o que ainda não existe. Turma ou professor que alguém já cadastrou com o nome fica como está. */
export function turmasDaEscola(b: Pick<Banco, 'livros' | 'equipe' | 'turmas'>): void {
  const agora = new Date();
  const ano = agora.getFullYear();
  const cadastro = () => [
    { tipo: 'CADASTRO', dados: {}, em: agora.toISOString(), por: 'Lívia Rocha' },
  ];
  const proximo = (lista: { id: number }[]) => Math.max(0, ...lista.map((x) => x.id)) + 1;
  const igual = (a: string, c: string) => a.toLocaleLowerCase('pt') === c.toLocaleLowerCase('pt');

  for (const { professor, idioma, turmas } of ESCOLA) {
    let livro = b.livros.find((l) => l.nome === LIVRO_A_DEFINIR && l.idioma === idioma);
    if (!livro) b.livros.push((livro = livroADefinir(proximo(b.livros), idioma)));
    let pessoa = b.equipe.find((c) => c.tipo === 'professores' && igual(c.nome, professor));
    if (!pessoa) b.equipe.push((pessoa = novoProfessor(b.equipe, professor, idioma, cadastro())));
    for (const texto of turmas) {
      const corte = texto.indexOf(' ');
      const [emoji, nome] = [texto.slice(0, corte), texto.slice(corte + 1)];
      if (b.turmas.some((t) => t.situacao === 'ATIVA' && igual(t.nome, nome))) continue;
      const id = proximo(b.turmas);
      b.turmas.push({
        id,
        codigo: `T${String(id).padStart(3, '0')}`,
        nome,
        emoji,
        idioma,
        livroId: livro.id,
        professorId: pessoa.id,
        ano,
        ciclo: 1,
        cicloInicio: `${ano}-01-01`,
        anteriores: [],
        capacidade: CAPACIDADE,
        horarios: [],
        situacao: 'ATIVA',
        avaliacao: null,
        vinculos: [],
        substituicoes: [],
        fechamento: structuredClone(FECHAMENTO_VAZIO),
        movimentos: cadastro(),
      });
    }
  }
}
/** A folha de presença da escola tem dez linhas por página. */
const CAPACIDADE = 10;

/** Só o primeiro nome e o idioma são conhecidos. O resto a secretaria completa. */
export function novoProfessor(
  equipe: ColaboradorGravado[],
  nome: string,
  idioma: string,
  movimentos: ColaboradorGravado['movimentos'],
): ColaboradorGravado {
  const n = equipe.filter((c) => c.tipo === 'professores').length + 1;
  return {
    id: Math.max(0, ...equipe.map((c) => c.id)) + 1,
    tipo: 'professores',
    codigo: `PROF${String(n).padStart(3, '0')}`,
    nome,
    cpf: '',
    nascimento: '',
    telefone: '',
    email: '',
    endereco: {
      cep: '',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      uf: '',
    },
    admissao: '',
    desligamento: '',
    ativo: true,
    cargo: '',
    setor: '',
    formacao: '',
    idiomas: [idioma],
    disponibilidade: [],
    ausencias: [],
    movimentos,
  };
}
