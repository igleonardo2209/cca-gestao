{
  const c = window.CCA_CONTATO ?? {};
  const id = (x) => document.getElementById(x);

  // Menu do celular
  const menu = id('menu');
  const abrir = id('abrir-menu');
  const mostrar = (sim) => {
    menu.classList.toggle('aberto', sim);
    abrir.setAttribute('aria-expanded', String(sim));
  };
  abrir.addEventListener('click', () => mostrar(!menu.classList.contains('aberto')));
  menu.addEventListener('click', (e) => e.target.closest('a') && mostrar(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menu.classList.contains('aberto')) return;
    mostrar(false);
    abrir.focus();
  });

  // Dados da escola: o que falta não aparece, e a prévia diz o que é.
  const campos = [
    ['whatsapp', 'WhatsApp', c.whatsapp && `https://wa.me/${c.whatsapp}`],
    ['telefone', 'Telefone', c.telefone && `tel:${c.telefone.replace(/[^\d+]/g, '')}`],
    ['email', 'E-mail', c.email && `mailto:${c.email}`],
    [
      'endereco',
      'Endereço',
      c.endereco &&
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}`,
    ],
    ['horario', 'Horário de atendimento', ''],
    ['sistema', 'Endereço do sistema', ''],
    ['instagram', 'Instagram', c.instagram && `https://www.instagram.com/${c.instagram}/`],
  ];
  const falta = campos.filter(([k]) => !c[k]).map(([, nome]) => nome);
  if (falta.length) {
    id('previa').textContent = `Prévia para a escola. Falta informar: ${falta.join(', ')}.`;
    id('previa').hidden = false;
  }
  for (const [k, nome, link] of campos) {
    if (!c[k] || k === 'sistema') continue;
    const linha = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = nome;
    const texto = k === 'instagram' ? `@${c[k]}` : k === 'whatsapp' ? 'Abrir conversa' : c[k];
    if (link) {
      const a = document.createElement('a');
      a.href = link;
      a.textContent = texto;
      dd.append(a);
    } else dd.textContent = texto;
    linha.append(dt, dd);
    id('dados-contato').append(linha);
  }

  // Painel do colaborador: só um link para a tela de entrada do sistema.
  if (c.sistema) {
    for (const a of document.querySelectorAll('[data-sistema]')) a.href = c.sistema;
    id('entrar').hidden = false;
    id('sem-sistema').hidden = true;
  }

  // A mensagem só é montada aqui: quem envia é a própria pessoa, no WhatsApp dela.
  id('mensagem').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const semNome = !d.nome.trim();
    id('erro-nome').hidden = !semNome;
    id('nome').setAttribute('aria-invalid', String(semNome));
    if (semNome) return id('nome').focus();
    const texto = [
      `Olá! Meu nome é ${d.nome.trim()}.`,
      `Quero saber sobre o curso de ${d.idioma} para ${d.para}.`,
      d.extra.trim(),
    ]
      .filter(Boolean)
      .join('\n');
    if (c.whatsapp)
      window.open(
        `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(texto)}`,
        '_blank',
        'noopener',
      );
    id('resposta').textContent = c.whatsapp
      ? 'A conversa abriu em outra aba. Falta só enviar.'
      : `Falta informar o WhatsApp da escola. Quando houver, a mensagem será:\n\n${texto}`;
  });
}
