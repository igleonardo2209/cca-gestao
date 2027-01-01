import { reais } from '../../shared/dinheiro';
import { comDesconto, ConfiguracaoContrato, Contrato, cursoDe, total } from './modelos';

const numero = (n: number) => String(n);
/** O que se pode pôr entre colchetes no texto. O valor vem do que foi preenchido no contrato. */
const CAMPOS: Record<string, (c: Omit<Contrato, 'quadro' | 'texto'>) => string> = {
  Aluno: (c) => c.pessoa.nome,
  Responsável: (c) => c.pessoa.responsavel,
  Curso: (c) => `${cursoDe(c.idioma)} – ${c.livro.toUpperCase()}`,
  Ano: (c) => numero(c.ano),
  Empresa: (c) => c.empresa.razaoSocial,
  Cidade: (c) => c.empresa.cidade,
  'Carga horária': (c) => numero(c.condicoes.cargaHoraria),
  Meses: (c) => numero(c.condicoes.meses),
  'Horas por semana': (c) => numero(c.condicoes.horasSemana),
  'Valor total': (c) => reais(total(c.condicoes)),
  Parcelas: (c) => numero(c.condicoes.parcelas),
  'Valor da parcela': (c) => reais(c.condicoes.parcela),
  Desconto: (c) => reais(c.condicoes.desconto),
  'Valor com desconto': (c) => reais(comDesconto(c.condicoes)),
  'Primeiro vencimento': (c) => numero(c.condicoes.primeiroDia),
  Vencimento: (c) => numero(c.condicoes.dia),
  'Valor do material': (c) => reais(c.condicoes.material),
};
export const CAMPOS_CONTRATO = Object.keys(CAMPOS);
export const MAX_TEXTO = 30_000;

const ENTRE_COLCHETES = /\[([^\][\n]{1,40})\]/g;
/** Nomes entre colchetes que o sistema não sabe preencher. */
export const desconhecidos = (texto: string): string[] => [
  ...new Set(
    [...texto.matchAll(ENTRE_COLCHETES)].map((m) => m[1]).filter((n) => !Object.hasOwn(CAMPOS, n)),
  ),
];
/** Campo vazio vira um espaço para completar à mão. */
export const preencher = (texto: string, c: Omit<Contrato, 'quadro' | 'texto'>): string =>
  texto.replace(ENTRE_COLCHETES, (tudo, nome: string) =>
    // Asterisco no dado não pode virar negrito.
    Object.hasOwn(CAMPOS, nome) ? CAMPOS[nome](c).replaceAll('*', '') || '____________' : tudo,
  );

export interface Linha {
  tipo: 'titulo' | 'texto';
  destaque: boolean;
  partes: { texto: string; forte: boolean }[];
}
/** `# ` é título, `> ` é fundo cinza e `**` é negrito. O número da cláusula sai em negrito sozinho. */
export function linhas(texto: string): Linha[] {
  return texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const titulo = l.startsWith('# ');
      const destaque = l.startsWith('> ');
      const corpo = titulo || destaque ? l.slice(2).trim() : l;
      const marcado = corpo.replace(/^(\d+\.\d+\s*[-–]?)(?=\s)/, '**$1**');
      return {
        tipo: titulo ? 'titulo' : 'texto',
        destaque,
        partes: marcado
          .split('**')
          .map((t, i) => ({ texto: t, forte: titulo || i % 2 === 1 }))
          .filter((p) => p.texto),
      };
    });
}

/** Do contrato da escola (dezembro de 2026), sem mudar as cláusulas. O que varia virou campo. */
const QUADRO = `O valor total deste contrato é de R$ [Valor total] contudo será parcelado em [Parcelas] parcelas de: R$ [Valor da parcela] com desconto de R$ [Desconto] até o vencimento: **R$ [Valor com desconto]**. Sendo a 1ª Mensalidade para o dia [Primeiro vencimento] e o restante dos vencimentos para todo dia [Vencimento] **cada mês**. Dando direito à carga horária de ( [Horas por semana] ) **hora(s)** por semana.
Obs.: O valor a ser pago no contrato e/ou no carnê será o valor com desconto, válido até a data do vencimento.
Caso o mesmo atrase o pagamento, perderá R$ [Desconto] do desconto adquirido.`;

const TEXTO = `# Carga Horária
> 1.1 - A carga horária do curso é de **[Carga horária]** horas que deverá ser concluída em no máximo **[Meses]** meses. Não concluindo neste prazo, o aluno continuará efetuando o pagamento por quantos meses forem necessários até que finalize o curso.
> 1.2 - Quando não houver aula em razão de fechamento da **CCA IDIOMAS** em treinamentos, os mesmos serão contabilizados e devidamente repostos, deixando o aluno isento de pagar valor adicional pelos mesmos.
# Do atraso de pagamento, Protesto, Juros e Multa:
2.1 – Protesto após 60 dias.
2.2 – Juros de mora R$ 0,45 ao dia.
2.3 – Multa de 2% após o vencimento.
# Rescisão unilateral:
3.1 - A escola poderá se achar conveniente, rescindir este contrato, se por ventura houver falta de pagamento das parcelas após o 1º mês de atraso, sem cobrança do débito existente, como também da multa rescisória, nos termos da legislação vigente, independentemente de notificação ou interpelação judicial ou extrajudicial.
# Transferência:
4.1 - Na impossibilidade do aluno em assistir as aulas, num prazo de até 01 ( Um ) mês da data de assinatura do contrato poderá ceder seus direitos à outra pessoa idônea, que continuará pagando as mensalidades.
# Reajuste de valores deste contrato e Alunos à Vista:
> 5.1 – A mensalidade acima pactuada não poderá ser reajustada até o termino do contrato sem consentimento de ambas as partes. Caso necessite alterar a carga horária, deverá pagar o valor de R$ 78,00 (Setenta e oito reais) referente à alteração de financeiro, contrato e carnê de pagamento.
5.2 – Em caso de perda do carnê deverá comunicar a Escola para providenciar segunda via e pagar uma taxa de R$ 5,00 (cinco reais).
5.3 - O aluno com pagamento à vista tem um prazo determinado no momento da contratação para concluir o curso e caso o mesmo não conclua no período acordado, para dar continuidade, deverá pagar a taxa no valor de R$ 60,00 (reais) por quantos meses forem necessários para conclusão do mesmo.
# Material Didático dos Cursos de Inglês e Espanhol:
> 6.1 – Os materiais serão entregues no início de cada módulo, sem nenhum prejuízo ao aprendizado do aluno e sem acréscimo nos valores deste contrato, desde que esteja com suas mensalidades em dias.
> 6.2 - Em caso de perda do material didático, o aluno deverá adquirir um novo material para que não haja perda no nível de aprendizagem.
# Mudança de horário, reposição e horários flexíveis dos Cursos de Inglês e Espanhol:
7.1 - Poderão alterar o horário do curso conforme sua necessidade e disponibilidade de turmas na escola, sem que seja cobrada nenhuma taxa.
> 7.2 - Em caso de faltas, o aluno deverá justificá-las por meio de atestado médico ou de algum documento por escrito que comprovem o motivo de sua ausência. Dessa forma não serão cobrados os dias correspondentes, pois o mesmo para marcar reposição deverá pagar uma taxa de R$ 20,00 (vinte reais).
7.3 – Referente aluno de horários flexíveis deverá entrar em contato com 24 horas de antecedência para o agendamento da aula.
# Curso:
**8.1 - Custo do Material: O valor total do material é de R$ [Valor do material] não incluso no valor das parcelas.**
8.2 - A contratada ministrará aulas de Inglês e espanhol de acordo com as diretrizes pedagógicas e metodológicas praticadas por esta escola. Aulas ministradas em Inglês ou Espanhol desde o primeiro dia. Não trabalhamos com tradução, o que significa maior imersão no idioma e maior desenvolvimento. O aluno será avaliado e deve ter nota média mínima ( média 6,0 ). Ficando abaixo da média será necessário fazer prova de recuperação ao custo de R$ 20,00. Caso não obtenha média suficiente, será necessário refazer o módulo.
8.3 - Não estão incluídos neste contrato, nem são remunerados pelo preço nele estabelecido provas de recuperação, provas de segunda chamada (feitas após o período estabelecido pela escola) e preparação para exames internacionais, dentre eles, o **Exame Internacional de Cambridge** na conclusão do curso avançado, onde será cobrado do aluno o valor de R$ 1429,00 (reais) referente a realização do exame + curso preparatório. Valor esse que deverá ser pago durante o tempo do curso preparatório (4 meses).
# Forma de pagamento:
9.1 - Poderá pagar o valor deste contrato à vista ou parcelado através de boletos emitidos pela escola e pagáveis na rede bancária.
# Trancamento:
10.1 - Poderá ser realizado no prazo máximo de 03 (Três) meses, sendo que para o mesmo deverá antecipar o pagamento das mensalidades, ou pagá-las no retorno sem cobrança de juros ou multas, desde que a contratada seja devidamente avisada com no mínimo 15 dias de antecedência da data de vencimento do boleto.
10.2 - Após o trancamento terá direito de repor as aulas sem cobrança de taxa para reposição.
# Cancelamento e Danos ao Patrimônio:
11.1 - Deverão estar com suas mensalidades em dias, o (a) aluno (a) ou responsável deverá pagar a mensalidade referente ao mês que o curso for cancelado e efetuar o pagamento da multa de rescisão de contrato no valor de **R$ 160,00 (cento e sessenta reais), incluindo possíveis parcelas do material didático, caso essas não tenham sido pagas.** Independente do mês em que ocorrer a rescisão.
> 11.2 – A partir do sétimo dia da efetivação da matrícula será cobrado o valor integral da multa, onde o aluno deverá pagar mesmo que não tenha assistido há nenhuma aula. Até o sexto dia será cobrado apenas uma taxa operacional de R$ 15,00 (reais) pela assinatura do contrato.
> 11.3 - Não haverá devolução de mensalidades já efetuadas.
11.4 - Deverão preencher e assinar o Termo de Cancelamento.
11.5 - O afastamento sem um comunicado oficial à escola, não o libera de suas responsabilidades.
11.6 - Qualquer dano causado ao patrimônio físico ou material da Escola, deverá ser restituído em até 3 dias.
# Término do curso antes do período determinado:
12.1 - A conclusão do curso antes da quitação das parcelas pactuadas acima não o libera de suas obrigações perante esta empresa.
12.2 - O certificado será emitido após a quitação total deste contrato.
12.3 - Poderão revisar os cursos durante o pagamento das parcelas restantes.
# Método de Ensino:
13.1 – Material didático desenvolvido pela Cambridge University Press.
# Da Vigência e Renovação Automática:
13.3 – O presente contrato terá vigência de 01 (um) ano, iniciando a partir da data de assinatura deste contrato. Ao final do período acima, o contrato será prorrogado automaticamente por igual período, garantindo a continuidade do curso ao CONTRATANTE, desde que:
a) O aluno não manifeste, por escrito e com antecedência mínima de 15 dias antes do término, o interesse em não renovar ;
b) O aluno esteja em dias com suas obrigações financeiras ;
b) Na renovação automática, as parcelas serão reajustadas conforme tabela de preços da instituição.
Assumo inteira responsabilidade pelas informações prestadas e autorizo sua confirmação. Comprometo-me a informar a **CCA IDIOMAS**, em caso de mudança, meu novo endereço residencial e comercial. Autorizo, nos termos do parágrafo 2º ART 43 do Código de Defesa do Consumidor (CDC), o registro do meu débito, nos Órgãos de Proteção ao Crédito, caso haja inadimplência no cumprimento de minhas obrigações perante esta empresa. As partes contratantes elegem o foro da comarca de Planaltina de Goiás (GO) para dirimir quaisquer questões decorrentes deste contrato. E por estarem justas e contratadas, as partes firmam o presente contrato em 02 (Duas) vias de igual teor, e forma para um só efeito legal.`;

/** Prazos do contrato que a escola enviou; mensalidades informadas em 29/12/2026. */
const CONDICOES = {
  cargaHoraria: 100,
  meses: 12,
  horasSemana: 2,
  materialIncluso: false,
  parcelas: 12,
  primeiroDia: 10,
  dia: 10,
};
/** Para começar. A direção muda em Configurações. */
export const contratoInicial = (): ConfiguracaoContrato => ({
  empresa: 'CCA IDIOMAS EIRELI – CASA DE CULTURA AMERICANA',
  quadro: QUADRO,
  texto: TEXTO,
  descontoMaximo: null,
  modelos: [
    {
      id: 1,
      nome: 'Contrato 1 – Global, Interchange, Passages e Espanhol',
      colecoes: ['Global Changer', 'Interchange', 'Passages', 'Espacio Joven'],
      condicoes: { ...CONDICOES, parcela: 19_990 },
    },
    {
      id: 2,
      nome: 'Contrato 2 – Pippa and Pop e Guess What',
      colecoes: ['Pippa and Pop', 'Guess What'],
      condicoes: { ...CONDICOES, parcela: 17_990 },
    },
  ],
});
