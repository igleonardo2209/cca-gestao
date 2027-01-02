import type { Livro } from '../app/features/materiais/modelos';
import { criteriosNaProva, LIVRO_A_DEFINIR } from '../app/features/materiais/modelos';
import type { EntregaEnviada } from '../app/features/frequencia/tarefas';
import { ehThematic, nomeNaNota } from '../app/features/thematic/modelos';
import type { Horario } from '../app/shared/modelos-pessoa';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { diaSemAula } from './calendario';
import type { AlunoGravado, Banco } from './dados';
import { aulasNoDia } from './frequencia';
import { planosIniciais } from './planos-iniciais';
import { provasDe } from './regras-turma';
import { type ThematicGravada, valorDaApresentacao } from './thematic';
import { FECHAMENTO_VAZIO, type TurmaGravada } from './turmas';

/** Marca as turmas e os alunos inventados, para a equipe não confundir com os da escola. */
const EMOJI = '🧪';
export const AVISO_TESTE = 'Aluno fictício, criado para testes.';
const SEMANAS = 9;
const POR = 'Sistema';

/** Quem dá aula em cada livro. Nas próprias turmas, cada acesso de teste tem o que mostrar. */
const LIVROS: [professor: string, livros: string[]][] = [
  [
    'Amanda',
    ['Interchange Intro', 'Interchange 1', 'Passages 1', 'Guess What I', 'Pippa and Pop I'],
  ],
  ['Ana Clara', ['Interchange 2', 'Passages 2']],
  ['Bia', ['Interchange 3', 'Guess What II', 'Guess What III']],
  ['Melissa', ['Global Changer Starter', 'Global Changer I', 'Global Changer II']],
  ['Coordenador/Professor CCA', ['Pippa and Pop II', 'Pippa and Pop III']],
  [
    'Deusene',
    [
      'Espacio Joven A1',
      'Espacio Joven A2.1',
      'Espacio Joven A2.2',
      'Espacio Joven B1.1',
      'Espacio Joven B1.2',
    ],
  ],
];
/** Já têm todas as notas: servem para testar o fechamento, o certificado e a troca de livro. */
const COMPLETAS = ['Interchange Intro', 'Guess What I', 'Espacio Joven A1'];

/** Cinco alunos por turma, sempre nestas situações, nesta ordem. */
const PERFIS = ['BOM', 'REGULAR', 'EM_RECUPERACAO', 'RECUPERADO', 'FALTOSO'] as const;
type Perfil = (typeof PERFIS)[number];
const RENDIMENTO: Record<Perfil, number> = {
  BOM: 0.9,
  REGULAR: 0.74,
  EM_RECUPERACAO: 0.72,
  RECUPERADO: 0.78,
  FALTOSO: 0.7,
};

const NOMES = [
  ...['Alice', 'Benício', 'Cecília', 'Davi', 'Elisa', 'Fábio', 'Giovana', 'Henrique', 'Íris'],
  ...['Joaquim', 'Lara', 'Murilo', 'Nina', 'Otávio', 'Paola', 'Renan', 'Sabrina', 'Tomás'],
  ...['Valentina', 'Wesley'],
];
const SOBRENOMES = [
  'Teste Alves',
  'Teste Borges',
  'Teste Cardoso',
  'Teste Duarte',
  'Teste Esteves',
];

const proximo = (lista: { id: number }[]) => Math.max(0, ...lista.map((x) => x.id)) + 1;
const cadastro = (dia: string) => [
  { tipo: 'CADASTRO', dados: {}, em: `${dia}T12:00:00.000Z`, por: POR },
];

/**
 * Uma turma por livro, com chamadas, notas, tarefas e planos até ontem.
 * Só acrescenta: nada do que já existe muda. Livro sem avaliação ou sem professor fica de fora.
 */
export function comTurmasDeTeste(b: Banco): Banco {
  const hoje = hojeIso();
  const comeco = somarDias(hoje, -7 * SEMANAS);
  incluirAno(b, Number(comeco.slice(0, 4)));
  const novas: TurmaGravada[] = [];
  for (const [professor, nomes] of LIVROS)
    for (const nome of nomes) {
      const livro = b.livros.find((l) => l.nome === nome && l.disponivel);
      const pessoa =
        livro &&
        b.equipe
          .filter((c) => c.tipo === 'professores' && c.ativo && c.idiomas.includes(livro.idioma))
          .sort((x, y) => Number(y.nome === professor) - Number(x.nome === professor))[0];
      if (!livro?.ativo || !pessoa || b.turmas.some((t) => t.nome === `Teste ${nome}`)) continue;
      const t = turma(b, livro, pessoa.id, comeco, novas.length);
      b.turmas.push(t);
      novas.push(t);
      const provas = provasDe(t).length;
      const completas = COMPLETAS.includes(nome)
        ? provas
        : Math.min(provas - 1, livro.ativo.unidadesPorProva === 2 ? 2 : 3);
      chamadas(b, t, pessoa.nome, comeco, completas);
      notas(b, t, completas, comeco);
    }
  b.planos.push(...planosIniciais({ ...b, turmas: novas }).map((p) => ({ ...p, comentarios: [] })));
  return b;
}

/** As chamadas podem começar no ano passado, que precisa existir como ano letivo. */
function incluirAno(b: Banco, ano: number): void {
  if (b.anos.some((a) => a.ano === ano)) return;
  b.anos.push({ ano, inicio: `${ano}-01-01`, fim: `${ano}-12-31` });
  b.anos.sort((x, y) => x.ano - y.ano);
}

function turma(
  b: Banco,
  livro: Livro,
  professorId: number,
  comeco: string,
  n: number,
): TurmaGravada {
  const id = proximo(b.turmas);
  const alunos = PERFIS.map((_, i) =>
    aluno(b, livro, i, comeco, NOMES[(n + i * 4) % NOMES.length]),
  );
  return {
    id,
    codigo: `T${String(id).padStart(3, '0')}`,
    nome: `Teste ${livro.nome}`,
    emoji: EMOJI,
    idioma: livro.idioma,
    livroId: livro.id,
    professorId,
    ano: Number(comeco.slice(0, 4)),
    ciclo: 1,
    cicloInicio: comeco,
    anteriores: [],
    capacidade: 10,
    horarios: horarioLivre(b, professorId),
    situacao: 'ATIVA',
    avaliacao: structuredClone(livro.ativo),
    vinculos: alunos.map((a) => ({
      alunoId: a.id,
      inicio: comeco,
      fim: null,
      saida: null,
      desde: 1,
    })),
    substituicoes: [],
    fechamento: structuredClone(FECHAMENTO_VAZIO),
    movimentos: cadastro(comeco),
  };
}

/** Duas aulas por semana, no primeiro horário em que o professor não tem outra turma. */
function horarioLivre(b: Banco, professorId: number): Horario[] {
  const ocupados = b.turmas
    .filter((t) => t.situacao === 'ATIVA' && t.professorId === professorId)
    .flatMap((t) => t.horarios);
  const opcoes = [
    ['14:00', '15:30'],
    ['16:00', '17:30'],
    ['18:00', '19:30'],
    ['19:30', '21:00'],
    ['08:00', '09:30'],
    ['10:00', '11:30'],
  ].flatMap(([inicio, fim]) =>
    [
      [1, 3],
      [2, 4],
    ].map((dias) => dias.map((dia) => ({ dia, inicio, fim }))),
  );
  const livre = (h: Horario) =>
    !ocupados.some((o) => o.dia === h.dia && o.inicio < h.fim && h.inicio < o.fim);
  return opcoes.find((o) => o.every(livre)) ?? opcoes[0];
}

function aluno(b: Banco, livro: Livro, i: number, entrada: string, primeiro: string): AlunoGravado {
  const id = Math.max(b.proximoAluno, proximo(b.alunos));
  b.proximoAluno = id + 1;
  const ano = Number(entrada.slice(0, 4));
  const infantil = livro.publico === 'INFANTIL';
  const menor = infantil || i % 2 === 1;
  const idade = infantil ? 6 + i : menor ? 13 + (i % 4) : 19 + i * 3;
  const dois = (n: number) => String(n).padStart(2, '0');
  const sobrenome = SOBRENOMES[i];
  const telefone = `1190001${String(id % 10000).padStart(4, '0')}`;
  const endereco = {
    cep: '',
    logradouro: 'Rua Exemplo',
    numero: String(id),
    complemento: '',
    bairro: 'Centro',
    cidade: 'Planaltina',
    uf: 'GO',
  };
  const responsavelId = proximo(b.responsaveis);
  if (menor)
    b.responsaveis.push({
      id: responsavelId,
      nome: `${i % 2 ? 'Paula' : 'Marcelo'} ${sobrenome}`,
      telefone,
      email: '',
      endereco,
    });
  const novo: AlunoGravado = {
    id,
    codigo: `CCA${String(id).padStart(4, '0')}`,
    nome: `${primeiro} ${sobrenome}`,
    // Sem CPF de propósito: um número válido poderia ser de alguém.
    cpf: '',
    genero: '',
    nascimento: `${ano - idade}-${dois((id % 12) + 1)}-${dois(((id * 5) % 28) + 1)}`,
    telefone: menor ? '' : telefone,
    email: '',
    endereco,
    entrada,
    observacao: AVISO_TESTE,
    situacao: 'ATIVO',
    exigeNivelamento: false,
    percursos: [{ idioma: livro.idioma, livroId: livro.id, situacao: 'EM_CURSO' }],
    nivelamentos: [],
    movimentos: cadastro(entrada),
    responsaveis: menor
      ? [
          {
            responsavelId,
            parentesco: i % 2 ? 'MAE' : 'PAI',
            principal: true,
            recebeComunicados: true,
          },
        ]
      : [],
  };
  b.alunos.push(novo);
  return novo;
}

/** O que cada perfil faz na aula `n`. O faltoso fica abaixo dos 70%; o bom nunca falta. */
function presenca(perfil: Perfil, n: number) {
  const justificada = (texto: string) => ({
    situacao: 'JUSTIFICADO' as const,
    justificativa: texto,
  });
  if (perfil === 'FALTOSO' && n % 5 < 2) return { situacao: 'AUSENTE' as const, justificativa: '' };
  if (perfil === 'FALTOSO' && n === 7) return justificada('Consulta médica.');
  if (perfil === 'REGULAR' && n % 8 === 3) return justificada('Avisou com antecedência.');
  if (perfil === 'REGULAR' && n % 8 === 6)
    return { situacao: 'AUSENTE' as const, justificativa: '' };
  if (perfil === 'EM_RECUPERACAO' && n % 6 === 4)
    return { situacao: 'AUSENTE' as const, justificativa: '' };
  return { situacao: 'PRESENTE' as const, justificativa: '' };
}
function entrega(perfil: Perfil, n: number): EntregaEnviada['situacao'] {
  if (perfil === 'BOM') return 'FEZ';
  if (perfil === 'FALTOSO') return n % 3 === 0 ? 'PARTE' : 'FEZ';
  return n % 4 === 1 ? 'PARTE' : 'FEZ';
}

function chamadas(b: Banco, t: TurmaGravada, por: string, comeco: string, completas: number) {
  const dias = Array.from({ length: 7 * SEMANAS }, (_, i) => somarDias(comeco, i)).filter(
    (d) => aulasNoDia(t, d).length && !diaSemAula(b, t, d),
  );
  const porProva = t.avaliacao!.unidadesPorProva!;
  const unidades = Math.min(t.avaliacao!.unidades!, (completas + 1) * porProva);
  dias.forEach((data, n) => {
    const unidade = Math.floor((n * unidades) / dias.length) + 1;
    const paginas = { de: n * 3 + 1, ate: n * 3 + 3 };
    b.aulas.push({
      turmaId: t.id,
      ciclo: 1,
      data,
      presencas: t.vinculos.map(({ alunoId }, i) => ({ alunoId, ...presenca(PERFIS[i], n) })),
      conteudo: `Unidade ${unidade}: vocabulário e conversação`,
      atividades: 'Exercícios do livro e diálogo em duplas',
      observacao: '',
      tarefa: 'Fazer todos os exercícios',
      tarefaPaginas: paginas,
      tarefaUnidade: unidade,
      // A tarefa da última aula ainda espera a conferência.
      entregas:
        n === dias.length - 1
          ? []
          : t.vinculos.map(({ alunoId }, i) => ({ alunoId, situacao: entrega(PERFIS[i], n) })),
      paginas,
      por,
      em: `${data}T21:00:00.000Z`,
    });
  });
}

/** `completas` provas inteiras e, se o livro não acabou, a seguinte pela metade. */
function notas(b: Banco, t: TurmaGravada, completas: number, comeco: string): void {
  const provas = provasDe(t);
  const cobertas = Math.min(provas.length, completas + 1);
  let id = proximo(b.avaliacoes);
  for (let p = 0; p < cobertas; p++) {
    const data = somarDias(comeco, Math.floor(((p + 1) * (7 * SEMANAS - 3)) / cobertas));
    // O workbook sai das tarefas de casa, como na escola.
    const criterios = criteriosNaProva(t.avaliacao!, p).filter((c) => !c.tarefas);
    const quais = p < completas ? criterios : criterios.slice(0, 1);
    quais.forEach((c, i) => {
      b.avaliacoes.push({
        id,
        turmaId: t.id,
        ciclo: 1,
        prova: provas[p],
        criterio: c.nome,
        nome: c.nome,
        descricao: '',
        data,
        maximo: c.pontos,
        peso: 1,
        professorId: t.professorId,
      });
      t.vinculos.forEach(({ alunoId }, k) => {
        const perfil = PERFIS[k];
        const valor = (fracao: number) => Math.round(c.pontos * Math.min(1, fracao) * 2) / 2;
        const normal = valor(RENDIMENTO[perfil] + ((alunoId + p * 3 + i * 5) % 5) * 0.02);
        // Sem prova escrita (Pippa and Pop) não há mínimo: a recuperação vem do total.
        const comMinimo = criterios.some((x) => x.minimo !== null);
        const mal = comMinimo ? c.minimo !== null : true;
        const baixa = valor(comMinimo ? 0.3 : 0.4);
        const tentativas = [{ valor: normal, data }];
        if (perfil === 'EM_RECUPERACAO' && p === completas - 1 && mal) tentativas[0].valor = baixa;
        if (perfil === 'RECUPERADO' && p === 0 && mal)
          tentativas.unshift({ valor: baixa, data: somarDias(data, -2) });
        b.notas.push({ avaliacaoId: id, alunoId, tentativas });
      });
      id++;
    });
  }
}

const TEMAS = ['Food around the world', 'My favorite place', 'Heroes', 'Music and movies'];
const TEMAS_ESPANHOL = ['Fiestas de España', 'Mi ciudad', 'Comidas típicas', 'Mi familia'];

/** As notas de Thematic Class das turmas de teste, abertas nos quatro critérios, e os próximos dias. */
export function thematicsDeTeste(b: Banco): Banco {
  const comDia = new Set<number>();
  for (const t of b.turmas) {
    const deTeste =
      t.nome.startsWith('Teste ') &&
      t.situacao === 'ATIVA' &&
      !t.anteriores.length &&
      t.vinculos.length > 0 &&
      t.vinculos.every((v) => b.alunos.find((a) => a.id === v.alunoId)?.observacao === AVISO_TESTE);
    if (!deTeste || b.thematics.some((x) => x.turmaId === t.id)) continue;
    const temas = t.idioma === 'Espanhol' ? TEMAS_ESPANHOL : TEMAS;
    const incluir = (data: string, tema: string, provas: string[]) => {
      const nova = {
        ...{ id: proximo(b.thematics), turmaId: t.id, ciclo: null, data, tema, provas },
        ...{ notas: [], por: POR, em: `${data}T12:00:00.000Z` },
      };
      b.thematics.push(nova);
      return nova as ThematicGravada;
    };
    const feitas = b.avaliacoes.filter(
      (a) =>
        a.turmaId === t.id &&
        ehThematic(a.criterio) &&
        a.nome === a.criterio &&
        a.data &&
        // O que alguém já mudou à mão fica como está.
        !b.alteracoes.some((x) => x.avaliacaoId === a.id),
    );
    feitas.forEach((a, i) => {
      const x = incluir(a.data!, temas[i % temas.length], [a.prova]);
      x.ciclo = t.ciclo;
      x.pontos = valorDaApresentacao(b);
      x.notas = b.notas
        .filter((n) => n.avaliacaoId === a.id)
        .map((n) => ({ alunoId: n.alunoId, valores: emQuatro(n.tentativas[0].valor) }));
      Object.assign(a, { nome: nomeNaNota(x.tema), thematicId: x.id });
    });
    // Uma por professor, para o calendário e o início não ficarem só com elas.
    if (comDia.has(t.professorId)) continue;
    comDia.add(t.professorId);
    const dia = Array.from({ length: 21 }, (_, i) => somarDias(hojeIso(), i + 3)).find(
      (d) => aulasNoDia(t, d).length && !diaSemAula(b, t, d) && b.anos.some((x) => x.fim >= d),
    );
    if (dia) incluir(dia, temas[feitas.length % temas.length], []);
  }
  return b;
}
/** Divide a nota em quatro partes quase iguais, sem mudar a soma. */
function emQuatro(total: number): number[] {
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / 4);
  return [0, 1, 2, 3].map((i) => (base + (i < centavos % 4 ? 1 : 0)) / 100);
}

/** Número provisório, pedido pela escola só para testar. O real ela ainda vai informar. */
const PAGINAS_DE_TESTE = 150;
/** De 16 a 18 aulas até hoje: com 8 páginas, sempre mais de 80% do livro. */
const POR_AULA = 8;

/**
 * Dá um total de páginas aos livros que não têm, e leva as turmas de teste com todas as notas até
 * perto do fim. Aula que a equipe já mudou fica como está.
 */
export function paginasDeTeste(b: Banco): Banco {
  for (const l of b.livros) if (l.nome !== LIVRO_A_DEFINIR) l.paginas ??= PAGINAS_DE_TESTE;
  for (const nome of COMPLETAS) {
    const t = b.turmas.find((x) => x.nome === `Teste ${nome}` && x.emoji === EMOJI);
    const aulas = b.aulas.filter((a) => a.turmaId === t?.id && a.ciclo === 1);
    aulas
      .sort((x, y) => x.data.localeCompare(y.data))
      .forEach((a, n) => {
        if (a.paginas?.de === n * 3 + 1)
          a.paginas = { de: n * POR_AULA + 1, ate: (n + 1) * POR_AULA };
      });
  }
  return b;
}
