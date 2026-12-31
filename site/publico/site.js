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

  // Ao rolar, a logo e a curva do cabeçalho diminuem; o menu marca a parte que está na tela.
  const topo = document.querySelector('.topo');
  const partes = [...menu.querySelectorAll('a[href^="#"]:not(.botao, .equipe)')].map((a) => [
    a,
    document.querySelector(a.hash),
  ]);
  const acompanhar = () => {
    topo.classList.toggle('rolou', scrollY > 24);
    for (const [a, parte] of partes) {
      const r = parte.getBoundingClientRect();
      if (r.top <= innerHeight / 3 && r.bottom > innerHeight / 3)
        a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  };
  addEventListener('scroll', acompanhar, { passive: true });
  acompanhar();

  // Dados da escola: o que falta não aparece, e a prévia diz o que é.
  // O sistema não entra na conta: sem ele, a página já diz que o portal está em preparação.
  const campos = [
    ['whatsapp', 'WhatsApp', c.whatsapp && `https://wa.me/${c.whatsapp}`],
    ['telefone', 'Telefone', c.telefone && `tel:${c.telefone.replace(/[^\d+]/g, '')}`],
    ['email', 'E-mail', c.email && `mailto:${c.email}`],
    ['endereco', 'Endereço', ''],
    ['horario', 'Horário de atendimento', ''],
    ['instagram', 'Instagram', c.instagram && `https://www.instagram.com/${c.instagram}/`],
  ];
  const falta = campos.filter(([k]) => !c[k]).map(([, nome]) => nome);
  if (falta.length) {
    id('previa').textContent = `Prévia para a escola. Falta informar: ${falta.join(', ')}.`;
    id('previa').hidden = false;
  }
  for (const [k, nome, link] of campos) {
    if (!c[k] || ['endereco', 'horario'].includes(k)) continue;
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

  // Depoimentos do intercâmbio: a parte só aparece quando há algum.
  for (const { nome, viagem, texto } of window.CCA_DEPOIMENTOS ?? []) {
    const relato = document.createElement('li');
    const fala = document.createElement('blockquote');
    const quem = document.createElement('p');
    const forte = document.createElement('strong');
    fala.textContent = texto;
    forte.textContent = nome;
    quem.append(forte, ` ${viagem}`);
    relato.append(fala, quem);
    document.querySelector('.relatos').append(relato);
    id('depoimentos').hidden = false;
  }

  // Portal do colaborador: só um link para a tela de entrada do sistema.
  if (c.sistema) {
    for (const a of document.querySelectorAll('[data-sistema]')) a.href = c.sistema;
    id('entrar').hidden = false;
    id('sem-sistema').hidden = true;
  }
  if (c.aluno) {
    for (const a of document.querySelectorAll('[data-aluno]')) a.href = c.aluno;
    for (const x of ['entrar-aluno', 'aluno-pronto']) id(x).hidden = false;
    for (const x of ['secretaria', 'sem-aluno']) id(x).hidden = true;
  }

  // Onde estamos: só com endereço e horário.
  if (c.endereco && c.horario) {
    id('onde').hidden = false;
    id('onde-endereco').textContent = c.endereco;
    id('onde-mapa').href =
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.endereco)}`;
    for (const h of c.horario) {
      const linha = id('horas').tBodies[0].insertRow();
      const dia = document.createElement('th');
      dia.scope = 'row';
      dia.textContent = h.nome;
      linha.append(dia);
      linha.insertCell().textContent =
        h.turnos.map(([de, ate]) => `${de} às ${ate}`).join('\n') || 'Fechado';
    }
    const ver = () => {
      const texto = window.CCA_ABERTO(c.horario);
      if (id('aberto').textContent !== texto) id('aberto').textContent = texto;
      id('aberto').classList.toggle('sim', texto.startsWith('Aberto'));
    };
    ver();
    setInterval(ver, 30_000);
  }

  // Botões do WhatsApp: com o número, abrem a conversa; sem ele, levam ao contato.
  const conversa = (texto) => `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(texto)}`;
  if (c.whatsapp) {
    for (const a of document.querySelectorAll('[data-whats]'))
      a.href = conversa(`Olá! ${a.dataset.whats || 'Quero saber sobre os cursos da CCA.'}`);
    id('flutuante').hidden = false;
  }

  // Nível do livro
  const nivel = id('nivel');
  const { ordem, livros, textos } = window.CCA_NIVEIS;
  const cria = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto });
  for (const b of document.querySelectorAll('[data-livro]'))
    b.addEventListener('click', () => {
      const livro = b.dataset.livro;
      const seus = livros[livro];
      id('nivel-livro').textContent = livro;
      id('nivel-nome').textContent =
        seus.length > 1
          ? `Do nível ${seus.join(' ao ')}`
          : `Nível ${seus[0]}: ${textos[seus[0]].nome}`;
      id('nivel-escala').replaceChildren(
        ...ordem.map((n) => {
          const passo = cria('li', n);
          passo.classList.toggle('este', seus.includes(n));
          return passo;
        }),
      );
      id('nivel-textos').replaceChildren(
        ...seus.flatMap((n) => {
          const lista = document.createElement('ul');
          lista.append(...textos[n].faz.map((x) => cria('li', x)));
          return [
            cria('h3', seus.length > 1 ? `${n}: ${textos[n].nome}` : 'O que esse nível quer dizer'),
            cria('p', textos[n].resumo),
            lista,
          ];
        }),
      );
      id('nivel-whats').href = c.whatsapp
        ? conversa(`Olá! Quero saber sobre o livro ${livro}.`)
        : '#contato';
      nivel.showModal();
      nivel.scrollTop = 0;
    });
  id('nivel-fechar').addEventListener('click', () => nivel.close());
  id('nivel-whats').addEventListener('click', () => nivel.close());
  // Tocar fora da janela também fecha.
  nivel.addEventListener('click', (e) => e.target === nivel && nivel.close());

  // Qual é o seu curso?
  const escolha = id('escolha');
  const sugerir = () => {
    const curso = window.CCA_CURSO(Object.fromEntries(new FormData(escolha)));
    id('res-nome').textContent = curso.nome;
    id('res-texto').textContent = curso.texto;
    if (c.whatsapp) id('res-link').href = conversa(`Olá! Quero saber sobre o curso ${curso.nome}.`);
  };
  escolha.addEventListener('change', sugerir);
  sugerir();

  // Os botões só aparecem nas frases que já têm gravação (data-som). O lento é outro arquivo, não um efeito daqui.
  for (const li of document.querySelectorAll('.frases [data-som]')) {
    li.append(id('ouvir-frase').content.cloneNode(true));
    for (const b of li.querySelectorAll('.ouvir')) {
      b.dataset.som = `som/${li.dataset.som}${b.dataset.modo === 'lento' ? '-lento' : ''}.mp3`;
      b.querySelector('.so-leitor').textContent = `: ${li.querySelector('.fala').textContent}`;
    }
  }
  const som = new Audio();
  let tocando;
  const marcar = (b) => {
    tocando?.setAttribute('aria-pressed', 'false');
    tocando = b;
    b?.setAttribute('aria-pressed', 'true');
  };
  som.addEventListener('ended', () => marcar());
  for (const b of document.querySelectorAll('.ouvir'))
    b.addEventListener('click', () => {
      const mesmo = tocando === b;
      som.pause();
      marcar();
      if (mesmo) return;
      marcar(b);
      id('sem-som').hidden = true;
      som.src = b.dataset.som;
      som.play().catch((e) => {
        if (e.name === 'AbortError' || tocando !== b) return;
        marcar();
        id('sem-som').hidden = false;
      });
    });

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
