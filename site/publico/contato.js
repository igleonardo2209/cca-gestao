/*
 * Tudo o que a escola precisa informar para o site ir ao ar. Só este arquivo muda.
 * O que ficar vazio não aparece, e o aviso de prévia continua no topo.
 */
window.CCA_CONTATO = {
  // Só números, com 55 e o DDD. Exemplo: '5511955550123'
  whatsapp: '5561981937918',
  // Como deve ser lido. Exemplo: '(11) 5555-0123'
  telefone: '(61) 98193-7918',
  // E-mail e Instagram já informados: entram junto com o domínio (D81).
  email: '',
  // Rua, número, bairro, cidade e estado.
  endereco: 'Qd 01 MR 06 Lote 29, Sobreloja, Setor Leste, Planaltina de Goiás, GO',
  // Dias: 0 é domingo e 6 é sábado.
  horario: [
    {
      nome: 'Segunda a quinta',
      dias: [1, 2, 3, 4],
      turnos: [
        ['08:30', '12:00'],
        ['14:00', '20:00'],
      ],
    },
    {
      nome: 'Sexta',
      dias: [5],
      turnos: [
        ['09:00', '12:00'],
        ['14:00', '17:00'],
      ],
    },
    { nome: 'Sábado', dias: [6], turnos: [['08:00', '13:00']] },
    { nome: 'Domingo', dias: [0], turnos: [] },
  ],
  // Só o nome do perfil, sem @.
  instagram: '',
  // Painel do colaborador: o sistema fica em um subdomínio do site. Sem sessão aberta, ele mostra a tela de login.
  // No endereço provisório da Cloudflare esse subdomínio não existe, então o botão não aparece.
  sistema: location.hostname.endsWith('.workers.dev')
    ? ''
    : `https://painelcolaborador.${location.hostname.replace(/^www\./, '')}`,
  // Entrada do painel do aluno, quando existir. Vazio, a página diz que está em preparação.
  aluno: '',
};
