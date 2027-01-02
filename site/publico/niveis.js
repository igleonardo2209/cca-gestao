/* Nível de cada livro no CEFR. Inglês pelo catálogo da editora (Interchange 2 e 3, sugestão a conferir pela escola);
   Espacio Joven pelo próprio nome. Os resumos são uma versão curta da escala global do CEFR. */
window.CCA_NIVEIS = {
  ordem: ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  livros: {
    'Pippa and Pop I': ['Pre-A1'],
    'Pippa and Pop II': ['Pre-A1'],
    'Pippa and Pop III': ['Pre-A1'],
    'Guess What I': ['Pre-A1', 'A1'],
    'Guess What II': ['A1'],
    'Guess What III': ['A1'],
    'Global Changer Starter': ['Pre-A1', 'A1'],
    'Global Changer I': ['A1'],
    'Global Changer II': ['A2'],
    'Interchange Intro': ['A1'],
    'Interchange 1': ['A2'],
    'Interchange 2': ['B1'],
    'Interchange 3': ['B1'],
    'Passages 1': ['B2'],
    'Passages 2': ['C1'],
    'Espacio Joven A1': ['A1'],
    'Espacio Joven A2.1': ['A2'],
    'Espacio Joven A2.2': ['A2'],
    'Espacio Joven B1.1': ['B1'],
    'Espacio Joven B1.2': ['B1'],
  },
  textos: {
    'Pre-A1': {
      nome: 'Primeiros contatos',
      resumo:
        'A etapa antes do A1: as primeiras palavras e frases curtas, com apoio de imagens e gestos.',
      faz: [
        'Cumprimentar e dizer o próprio nome',
        'Reconhecer palavras do dia a dia',
        'Responder a perguntas bem simples',
      ],
    },
    A1: {
      nome: 'Iniciante',
      resumo:
        'Entende e usa expressões do dia a dia e frases simples, quando a outra pessoa fala devagar e ajuda.',
      faz: [
        'Apresentar-se e apresentar outras pessoas',
        'Perguntar e dizer onde mora e o que tem',
        'Fazer pedidos simples',
      ],
    },
    A2: {
      nome: 'Básico',
      resumo:
        'Entende frases comuns sobre família, compras, trabalho e o lugar onde vive, e resolve tarefas simples de rotina.',
      faz: [
        'Conversar sobre a rotina e a família',
        'Fazer compras e pedir informações',
        'Contar, de forma simples, o que já fez',
      ],
    },
    B1: {
      nome: 'Intermediário',
      resumo:
        'Entende as ideias principais de assuntos conhecidos e se vira na maioria das situações de uma viagem.',
      faz: [
        'Contar experiências, planos e sonhos',
        'Dar uma opinião e explicar o motivo',
        'Escrever textos simples sobre temas conhecidos',
      ],
    },
    B2: {
      nome: 'Intermediário superior',
      resumo:
        'Entende as ideias principais de textos complexos e conversa com fluência e naturalidade.',
      faz: [
        'Conversar com nativos sem grande esforço',
        'Defender um ponto de vista, com prós e contras',
        'Escrever textos claros e detalhados',
      ],
    },
    C1: {
      nome: 'Avançado',
      resumo:
        'Entende textos longos e exigentes, inclusive o que fica nas entrelinhas, e se expressa sem procurar palavras.',
      faz: [
        'Falar com fluência e espontaneidade',
        'Usar o idioma no estudo e no trabalho',
        'Escrever textos bem organizados sobre temas complexos',
      ],
    },
  },
};
