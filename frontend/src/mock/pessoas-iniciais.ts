import type { Responsavel } from '../app/features/alunos/modelos';
import type { TipoEquipe } from '../app/features/equipe/modelos';
import { Endereco } from '../app/shared/modelos-pessoa';
import type { AlunoGravado, ColaboradorGravado } from './dados';

// Pessoas inventadas. Sem CPF de propósito: um número válido poderia ser de alguém.
const NOMES = [
  'Ana Clara Moura',
  'Bruno Sales',
  'Camila Teixeira',
  'Diego Farias',
  'Érica Lima',
  'Felipe Antunes',
  'Gabriela Souto',
  'Heitor Campos',
  'Isabela Freire',
  'João Vítor Braga',
  'Karina Lopes',
  'Lucas Meireles',
  'Marina Couto',
  'Nicolas Prates',
  'Olívia Rangel',
  'Pedro Bastos',
  'Quésia Amaral',
  'Rafael Dutra',
  'Sofia Peixoto',
  'Tiago Nogueira',
  'Úrsula Vidal',
  'Vinícius Barreto',
  'Yasmin Correia',
  'Zeca Machado',
];
const endereco = (n: number): Endereco => ({
  cep: '01000000',
  logradouro: 'Rua Exemplo',
  numero: String(n * 10),
  complemento: '',
  bairro: 'Centro',
  cidade: 'São Paulo',
  uf: 'SP',
});
const telefone = (n: number) => `1190000${String(n).padStart(4, '0')}`;
const inicio = (data: string) => ({
  tipo: 'CADASTRO',
  dados: {},
  em: `${data}T12:00:00.000Z`,
  por: 'Lívia Rocha',
});

export function pessoasIniciais() {
  const responsaveis: Responsavel[] = [];
  const ano = new Date().getFullYear();
  const alunos = NOMES.map((nome, i): AlunoGravado => {
    const id = i + 1;
    const menor = i % 3 !== 0;
    const entrada = `${ano - (i % 3)}-02-${String((i % 20) + 1).padStart(2, '0')}`;
    if (menor) {
      const sobrenome = nome.split(' ').slice(1).join(' ');
      responsaveis.push({
        id: responsaveis.length + 1,
        nome: `${i % 2 ? 'Paula' : 'Marcelo'} ${sobrenome}`,
        telefone: telefone(500 + i),
        email: '',
        endereco: endereco(id),
      });
    }
    const percursos: AlunoGravado['percursos'] = [];
    if (i % 6 !== 5)
      percursos.push({ idioma: 'Inglês', livroId: (i % 6) + 1, situacao: 'EM_CURSO' });
    if (i % 6 === 5 || i % 8 === 0)
      percursos.push({ idioma: 'Espanhol', livroId: 9, situacao: 'EM_CURSO' });
    const situacao = i === 7 ? 'INATIVO' : i === 13 ? 'DESISTENTE' : 'ATIVO';
    if (situacao !== 'ATIVO') percursos.forEach((p) => (p.situacao = 'INTERROMPIDO'));
    return {
      id,
      codigo: `CCA${String(id).padStart(4, '0')}`,
      nome,
      cpf: '',
      genero: '',
      nascimento: `${ano - (menor ? 11 + (i % 6) : 20 + i)}-${String((i % 12) + 1).padStart(2, '0')}-${String(((i * 7) % 27) + 1).padStart(2, '0')}`,
      telefone: menor ? '' : telefone(id),
      email: menor ? '' : `aluno${id}@demo.example`,
      endereco: endereco(id),
      entrada,
      observacao: '',
      situacao,
      exigeNivelamento: false,
      percursos,
      nivelamentos: [],
      movimentos: [
        inicio(entrada),
        ...(situacao === 'ATIVO'
          ? []
          : [
              {
                ...inicio(`${ano - 1}-11-10`),
                tipo: situacao === 'INATIVO' ? 'INATIVACAO' : 'DESISTENCIA',
              },
            ]),
      ],
      responsaveis: menor
        ? [
            {
              responsavelId: responsaveis.length,
              parentesco: i % 2 ? 'MAE' : 'PAI',
              principal: true,
              recebeComunicados: true,
            },
          ]
        : [],
    };
  });

  const equipe: ColaboradorGravado[] = [];
  const incluir = (tipo: TipoEquipe, nome: string, resto: Partial<ColaboradorGravado>) => {
    const n = equipe.filter((c) => c.tipo === tipo).length + 1;
    const id = equipe.length + 1;
    equipe.push({
      id,
      tipo,
      codigo: `${tipo === 'professores' ? 'PROF' : 'FUN'}${String(n).padStart(3, '0')}`,
      nome,
      cpf: '',
      nascimento: `${1980 + n}-0${n}-1${n}`,
      telefone: telefone(900 + id),
      email: `equipe${id}@demo.example`,
      endereco: endereco(id),
      admissao: `${ano - n}-02-01`,
      desligamento: '',
      ativo: true,
      cargo: '',
      setor: '',
      formacao: '',
      idiomas: [],
      disponibilidade: [],
      ausencias: [],
      movimentos: [inicio(`${ano - n}-02-01`)],
      ...resto,
    });
  };
  const semana = (de: string, ate: string, dias = [1, 2, 3, 4, 5]) =>
    dias.map((dia) => ({ dia, inicio: de, fim: ate }));
  incluir('professores', 'Daniel Nunes', {
    formacao: 'Letras – Inglês',
    idiomas: ['Inglês'],
    disponibilidade: semana('13:00', '21:00'),
  });
  incluir('professores', 'Renata Vilar', {
    formacao: 'Letras – Espanhol',
    idiomas: ['Espanhol'],
    disponibilidade: semana('08:00', '18:00', [1, 3, 5, 6]),
  });
  incluir('professores', 'Caio Mendonça', {
    formacao: 'Letras',
    idiomas: ['Inglês', 'Espanhol'],
    disponibilidade: semana('17:00', '22:00'),
  });
  incluir('funcionarios', 'Helena Prado', { cargo: 'DIRECAO', setor: 'Direção' });
  incluir('funcionarios', 'Marcos Teles', { cargo: 'COORDENACAO', setor: 'Pedagógico' });
  incluir('funcionarios', 'Lívia Rocha', { cargo: 'SECRETARIA', setor: 'Atendimento' });

  return { alunos, proximoAluno: alunos.length + 1, responsaveis, equipe };
}
