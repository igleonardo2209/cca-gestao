import { Page } from '@playwright/test';

/** Um número sobre a tela e o que ele quer dizer. */
export interface Marca {
  /** O nome do botão, campo, link ou título que está na tela. Se sumir, o manual não sai. */
  alvo: string | RegExp;
  tipo?: 'button' | 'link' | 'heading' | 'textbox' | 'combobox' | 'radio';
  texto: string;
}
export interface Tela {
  titulo: string;
  texto: string;
  rota: string;
  marcas: Marca[];
  /** Começa a foto neste título, e não no alto da página. */
  desde?: string;
  /** Outra conta de exemplo, quando a do manual não tem aulas. */
  conta?: string;
  /** O que fazer antes da foto. */
  antes?: (page: Page) => Promise<void>;
}
export interface Manual {
  arquivo: string;
  cargo: string;
  /** Botão da demonstração usado para as fotos. */
  conta: string;
  resumo: string;
  /** A tela do celular na capa. */
  celular: string;
  telas: Tela[];
  /** Perguntas do sistema, na ordem de quem começa do zero. */
  comeco?: { titulo: string; texto: string; perguntas: string[] };
}

const CHAMADA: Tela = {
  titulo: 'Fazer a chamada',
  texto:
    'Tudo da aula fica em uma página só. Registre no mesmo dia: a frequência e o andamento no livro dependem disso.',
  rota: '/frequencia/1/2027-03-10',
  marcas: [
    {
      alvo: 'Cronômetro',
      texto: 'Tempo para o intervalo ou uma atividade, em tela cheia e com alarme.',
    },
    {
      alvo: 'Conferir tarefa de casa',
      texto: 'Marque quem fez a tarefa passada na aula anterior.',
    },
    { alvo: 'Marcar todos como presentes', texto: 'Comece por aqui e mude só quem faltou.' },
  ],
};
const ENSINADO: Tela = {
  titulo: 'Registrar o que foi ensinado',
  texto: 'Na mesma página, logo abaixo da chamada.',
  rota: '/frequencia/1/2027-03-10',
  desde: 'O que foi ensinado',
  marcas: [
    {
      alvo: 'O que foi ensinado',
      tipo: 'heading',
      texto: 'Conteúdo, atividades, páginas feitas e a tarefa de casa para a próxima aula.',
    },
    {
      alvo: 'Salvar aula',
      texto: 'Nada vale antes de salvar, nem a chamada. Dá para abrir de novo e completar depois.',
    },
  ],
};
const NOTAS: Tela = {
  titulo: 'Lançar notas',
  texto:
    'O total é somado sozinho, e nota que ainda falta não conta como zero. No fim da página, toque em Salvar notas: ele salva a turma inteira.',
  rota: '/avaliacoes/1/2',
  marcas: [
    {
      alvo: /Prova escrita/,
      tipo: 'textbox',
      texto: 'Digite a nota de cada critério, sem passar do máximo escrito acima.',
    },
    {
      alvo: /Workbook/,
      tipo: 'textbox',
      texto: 'Já vem calculado pelas tarefas de casa conferidas. Digite só se quiser mudar.',
    },
  ],
};
const PLANEJAR: Tela = {
  titulo: 'Planejar as aulas',
  texto: 'A página mostra primeiro o que está pendente, para você não precisar procurar.',
  rota: '/planejamento',
  marcas: [
    {
      alvo: /Hoje.*Argentina/,
      tipo: 'link',
      texto: 'A coordenação pediu um ajuste: abra para ler o comentário.',
    },
    {
      alvo: /Planejar: Jordânia, Qui/,
      tipo: 'link',
      texto: 'Aula sem planejamento. Toque na data para escrever.',
    },
    { alvo: 'Semana seguinte', texto: 'Veja e planeje as próximas semanas.' },
  ],
};
const PEDIR: Tela = {
  titulo: 'Pedir uma impressão, um material ou ajuda',
  texto:
    'Use as Solicitações no lugar de mensagens soltas: quem recebe é avisado com som, e você acompanha até ficar pronto.',
  rota: '/solicitacoes/nova',
  marcas: [
    {
      alvo: 'Imprimir prova',
      tipo: 'radio',
      texto: 'Escolha o tipo do pedido. Os campos mudam conforme a escolha.',
    },
    { alvo: /Para quem/, tipo: 'combobox', texto: 'Secretaria, coordenação ou direção.' },
    {
      alvo: 'Enviar solicitação',
      texto: 'Depois de realizada, toque em Finalizar para mostrar que você viu.',
    },
  ],
};
const TURMA: Tela = {
  titulo: 'Acompanhar uma turma',
  texto: 'A página da turma junta horário, andamento no livro, tarefas, alunos e histórico.',
  rota: '/turmas/1',
  marcas: [
    {
      alvo: 'Aulas e presença',
      tipo: 'link',
      texto: 'As aulas registradas e a frequência de cada aluno.',
    },
    { alvo: 'Notas', tipo: 'link', texto: 'As provas e os resultados da turma.' },
    {
      alvo: 'Andamento no livro',
      tipo: 'heading',
      texto: 'Páginas feitas, a meta e a previsão de término.',
    },
  ],
};
const CORRECOES: Tela = {
  titulo: 'Aprovar correções de chamada',
  texto:
    'Quando um professor erra a chamada, ele pede a correção. Ela só vale depois que a coordenação aprova.',
  rota: '/frequencia',
  marcas: [
    {
      alvo: 'Correções para aprovar',
      tipo: 'heading',
      texto: 'Cada pedido mostra a turma, o dia e o que muda.',
    },
    { alvo: 'Recusar', texto: 'O professor é avisado.' },
    { alvo: 'Aprovar', texto: 'A chamada muda na hora.' },
    {
      alvo: 'Reposições',
      tipo: 'link',
      texto: 'Aulas de reposição marcadas e as que ainda faltam marcar.',
    },
  ],
};
const fechamento = (texto: string): Tela => ({
  titulo: 'Fechar as notas do livro',
  texto:
    'O professor finaliza, a coordenação revisa e a direção confirma. Só então a turma passa de livro.',
  rota: '/avaliacoes/1',
  marcas: [
    {
      alvo: 'Resultados da turma',
      tipo: 'heading',
      texto: 'Médias e situação de cada aluno no livro todo.',
    },
    { alvo: 'Fechamento do livro', tipo: 'heading', texto },
  ],
});
const INICIO_GERAL: Tela = {
  titulo: 'O dia começa no Dashboard',
  texto: 'É a primeira página depois de entrar: mostra o que pede atenção agora.',
  rota: '/dashboard',
  marcas: [
    { alvo: 'Personalizar', texto: 'Escolha os quadros que aparecem e a ordem deles.' },
    {
      alvo: 'Nova solicitação',
      tipo: 'link',
      texto: 'Peça algo a outro setor. Os pedidos para o seu setor aparecem neste quadro.',
    },
    { alvo: /Alunos em risco/, tipo: 'link', texto: 'Quem está com nota baixa ou muitas faltas.' },
  ],
};

/** A turma 1 passa de 80% do livro. */
async function turmaNoFimDoLivro(page: Page) {
  await page.evaluate(() => {
    const b = JSON.parse(localStorage['CCA_API_SIMULADA']);
    const t = b.turmas.find((x: { id: number }) => x.id === 1);
    b.livros.find((l: { id: number }) => l.id === t.livroId).paginas = 100;
    b.aulas
      .filter((a: { turmaId: number; ciclo: number }) => a.turmaId === 1 && a.ciclo === t.ciclo)
      .forEach((a: { paginas: unknown }, n: number) => {
        a.paginas = n ? null : { de: 1, ate: 90 };
      });
    localStorage['CCA_API_SIMULADA'] = JSON.stringify(b);
  });
  await page.goto('/materiais/solicitacao-de-livro');
}

async function pedidoDeExemplo(page: Page) {
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(() => {
    localStorage.setItem('CCA_TUTORIAL_VISTO', '1');
    localStorage.setItem('CCA_EXEMPLOS', '1');
  });
  await page.goto('/entrar');
  await page.getByRole('button', { name: 'Professor', exact: true }).click();
  await page.waitForURL(/dashboard/);
  await page.goto('/solicitacoes/nova');
  await page
    .getByRole('button', { name: 'Pedir material' })
    .or(page.getByText('Pedir material'))
    .first()
    .click();
  await page.getByRole('textbox', { name: 'Assunto' }).fill('Canetas');
  await page.getByRole('button', { name: 'Enviar solicitação' }).click();
  await page.getByText('Solicitação enviada.').waitFor();
  await page.getByRole('button', { name: /Daniel Nunes/ }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await page.getByRole('button', { name: 'Secretaria', exact: true }).click();
  await page.waitForURL(/dashboard/);
  await page.goto('/solicitacoes');
  await page
    .getByRole('link', { name: /Canetas/ })
    .first()
    .click();
}

export const MANUAIS: Manual[] = [
  {
    arquivo: 'professor',
    cargo: 'Professor',
    conta: 'Professor',
    resumo: 'Chamada, tarefas, notas, planejamento e pedidos à escola.',
    celular: '/planejamento',
    telas: [
      {
        titulo: 'O dia começa no Dashboard',
        texto:
          'É a primeira página depois de entrar: mostra a sua próxima aula e o que ficou pendente.',
        rota: '/dashboard',
        marcas: [
          {
            alvo: 'Abrir aula',
            tipo: 'link',
            texto: 'A aula de agora ou a próxima. Abre direto na chamada.',
          },
          {
            alvo: 'Aulas sem registro',
            tipo: 'heading',
            texto:
              'Aulas que já passaram e ainda não foram registradas. O ideal é esta lista ficar vazia.',
          },
          {
            alvo: 'Notificações e alertas',
            tipo: 'heading',
            texto: 'Avisos do sistema e da escola para você.',
          },
        ],
      },
      CHAMADA,
      ENSINADO,
      NOTAS,
      PLANEJAR,
      PEDIR,
    ],
  },
  {
    arquivo: 'coordenacao',
    cargo: 'Coordenação',
    conta: 'Coordenação',
    resumo: 'Turmas, correções de chamada, planejamentos e revisão das notas.',
    celular: '/turmas',
    telas: [
      INICIO_GERAL,
      CORRECOES,
      TURMA,
      fechamento('Revise aqui quando o professor finalizar. Depois, a direção confirma.'),
      PEDIR,
    ],
  },
  {
    arquivo: 'coordenador-professor',
    cargo: 'Coordenador/Professor',
    conta: 'Coordenação',
    resumo: 'O trabalho da coordenação e o das próprias turmas.',
    celular: '/horarios',
    telas: [
      INICIO_GERAL,
      { ...CHAMADA, conta: 'Professor' },
      { ...ENSINADO, conta: 'Professor' },
      { ...NOTAS, conta: 'Professor' },
      CORRECOES,
      TURMA,
      fechamento('Revise aqui quando o professor finalizar. Depois, a direção confirma.'),
    ],
  },
  {
    arquivo: 'secretaria',
    cargo: 'Secretaria',
    conta: 'Secretaria',
    resumo: 'Solicitações, alunos, matrículas e documentos.',
    celular: '/alunos',
    telas: [
      INICIO_GERAL,
      {
        titulo: 'Atender uma solicitação',
        texto: 'Os pedidos da equipe chegam com som. Quem pediu é avisado em cada etapa.',
        rota: '',
        antes: pedidoDeExemplo,
        marcas: [
          { alvo: 'Começar a atender', texto: 'Mostra a todos que você assumiu este pedido.' },
          { alvo: 'Recusar', texto: 'Se não der para atender. O sistema pede o motivo.' },
          {
            alvo: 'Escrever mensagem',
            tipo: 'textbox',
            texto: 'Tire uma dúvida com quem pediu, sem sair daqui.',
          },
        ],
      },
      {
        titulo: 'Encontrar e cadastrar alunos',
        texto: 'Digite o começo do nome para achar. Toque no cartão para abrir a ficha.',
        rota: '/alunos',
        marcas: [
          {
            alvo: 'Importar planilha',
            tipo: 'link',
            texto: 'Para cadastrar muitos alunos de uma vez.',
          },
          { alvo: 'Novo aluno', tipo: 'link', texto: 'Menor de idade precisa de um responsável.' },
          { alvo: /Situação/, tipo: 'combobox', texto: 'Ativos, inativos, formandos e formados.' },
        ],
      },
      {
        titulo: 'A ficha do aluno',
        texto: 'Reúne dados, contrato, livro, turma, notas, frequência, responsáveis e histórico.',
        rota: '/alunos/1',
        marcas: [
          {
            alvo: 'Emitir documento',
            tipo: 'link',
            texto: 'Declaração, certificado ou histórico.',
          },
          { alvo: 'Editar dados', tipo: 'link', texto: 'Telefone, endereço e responsáveis.' },
          { alvo: 'Fazer contrato', tipo: 'link', texto: 'Matrícula com os dados já preenchidos.' },
          {
            alvo: 'Definir idioma',
            texto: 'O idioma e o livro. Sem isso o aluno não entra em turma.',
          },
        ],
      },
      {
        titulo: 'Matrículas e rematrículas',
        texto: 'Mostra quem falta renovar, quem falta assinar e todos os contratos.',
        rota: '/matriculas',
        marcas: [
          { alvo: 'Novo contrato', tipo: 'link', texto: 'Contrato de um aluno novo.' },
          { alvo: /Falta renovar/, texto: 'Toque em cada número para ver quem está nele.' },
          {
            alvo: /^Renovar: /,
            tipo: 'link',
            texto: 'Contrato do próximo ano, com os dados já preenchidos.',
          },
        ],
      },
      {
        titulo: 'Solicitar o próximo livro',
        texto: 'Quando a turma chega a 80% do livro, os alunos dela aparecem aqui.',
        rota: '',
        antes: turmaNoFimDoLivro,
        marcas: [
          { alvo: /Precisam solicitar/, texto: 'Quem ainda não comprou o próximo livro.' },
          { alvo: /Livro solicitado/, texto: 'Quem já comprou, com valor, pagamento e data.' },
          { alvo: /^Solicitar livro/, texto: 'Registra o pagamento. O livro já vem escolhido.' },
        ],
      },
      {
        titulo: 'Emitir um documento',
        texto:
          'Confira a prévia com calma: depois de emitido, o documento recebe um número e não muda mais.',
        rota: '/documentos/novo?aluno=2',
        marcas: [
          { alvo: 'Trocar aluno', tipo: 'link', texto: 'Se abriu com o aluno errado.' },
          { alvo: 'Emitir e numerar', texto: 'Emite. Depois é só imprimir ou salvar em PDF.' },
        ],
      },
    ],
  },
  {
    arquivo: 'direcao',
    cargo: 'Direção',
    conta: 'Direção',
    resumo: 'Acessos da equipe, confirmação de resultados, relatórios e segurança.',
    celular: '/relatorios',
    comeco: {
      titulo: 'Os primeiros cadastros',
      texto:
        'O sistema oficial começa vazio, só com os livros e as regras de nota prontos. Siga esta ordem: cada passo usa o anterior.',
      perguntas: [
        'dados_escola',
        'ano_letivo',
        'novo_professor',
        'novo_funcionario',
        'novo_acesso',
        'importar',
        'definir_idioma',
        'nova_turma',
        'incluir_aluno',
      ],
    },
    telas: [
      INICIO_GERAL,
      {
        titulo: 'Os acessos da equipe',
        texto: 'A pessoa precisa estar cadastrada na equipe antes de receber um acesso.',
        rota: '/usuarios',
        marcas: [
          {
            alvo: 'Permissões dos cargos',
            tipo: 'link',
            texto: 'O que cada cargo pode ver e fazer. Vale para todos do cargo.',
          },
          {
            alvo: 'Novo acesso',
            tipo: 'link',
            texto: 'Cria o acesso e mostra uma senha provisória, uma vez só.',
          },
          {
            alvo: /^Abrir/,
            tipo: 'link',
            texto: 'Mudar o cargo, gerar outra senha, desbloquear ou desativar.',
          },
        ],
      },
      {
        titulo: 'O acesso de uma pessoa',
        texto: 'Entregue a senha em particular. A pessoa troca por uma dela na primeira entrada.',
        rota: '/usuarios/5',
        marcas: [
          { alvo: 'Gerar nova senha', texto: 'Para quem esqueceu a senha.' },
          {
            alvo: 'Desativar acesso',
            texto: 'Para quem saiu da equipe. O que ela registrou continua guardado.',
          },
          {
            alvo: /Cargo/,
            tipo: 'combobox',
            texto: 'Mude o cargo por aqui, sem criar outro acesso.',
          },
          { alvo: 'Salvar dados de acesso', texto: 'A mudança só vale depois de salvar.' },
        ],
      },
      fechamento('Depois da revisão da coordenação, confirme aqui o resultado de cada aluno.'),
      {
        titulo: 'Relatórios',
        texto: 'Escolha o relatório, use os filtros e só então baixe a planilha ou imprima.',
        rota: '/relatorios',
        marcas: [
          {
            alvo: /^Frequência por turma/,
            tipo: 'link',
            texto: 'Aulas dadas e presença de cada turma.',
          },
          { alvo: /^Médias por turma/, tipo: 'link', texto: 'Média, menor e maior resultado.' },
        ],
      },
      {
        titulo: 'Segurança e auditoria',
        texto: 'Mostra o que pede atenção na segurança. Vale abrir uma vez por semana.',
        rota: '/seguranca',
        marcas: [
          {
            alvo: 'Alertas',
            tipo: 'heading',
            texto: 'Contas bloqueadas e tentativas estranhas de entrada.',
          },
          { alvo: /^Auditoria/, tipo: 'link', texto: 'Quem mudou o quê, com o antes e o depois.' },
          {
            alvo: /^Backups/,
            tipo: 'link',
            texto: 'As cópias de segurança. O sistema faz uma por dia.',
          },
        ],
      },
    ],
  },
];
