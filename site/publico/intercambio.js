// CCA Abroad: o que se move ao rolar a página e o palco dos depoimentos (D136).
{
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cada peça entra uma vez, quando chega à tela. Sem este código, tudo aparece parado.
  const pecas = document.querySelectorAll('.abroad .colagem, .abroad .etapas li, .abroad .foto');
  if (!parado) {
    const entrada = new IntersectionObserver(
      (l) => {
        for (const { isIntersecting, target } of l) {
          if (!isIntersecting) continue;
          target.classList.add('chegou');
          entrada.unobserve(target);
        }
      },
      { threshold: 0.15 },
    );
    for (const p of pecas) {
      p.classList.add('entra');
      entrada.observe(p);
    }
  }

  const lista = window.CCA_DEPOIMENTOS ?? [];
  const palco = document.getElementById('depoimentos');
  const FOTO = { Londres: 'londres-certificado', Santiago: 'santiago-certificado' };
  const novo = (nome, classe, texto) => {
    const e = document.createElement(nome);
    if (classe) e.className = classe;
    if (texto) e.textContent = texto;
    return e;
  };
  if (lista.length) {
    const falas = palco.querySelector('.falas');
    const nomes = palco.querySelector('.nomes');
    const fotos = [...palco.querySelectorAll('.palco-foto img')];
    const pausa = palco.querySelector('.pausa');
    const mostrar = (n) => {
      [...falas.children].forEach((f, i) => f.classList.toggle('vez', i === n));
      [...nomes.children].forEach((b, i) => {
        b.classList.toggle('vez', i === n);
        b.classList.toggle('visto', i < n);
        if (i === n) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      const arquivo = FOTO[lista[n].viagem] ?? FOTO.Londres;
      for (const f of fotos) f.classList.toggle('vez', f.dataset.foto === arquivo);
    };
    const pausar = (sim) => {
      palco.classList.toggle('pausado', sim);
      pausa.textContent = sim ? 'Continuar' : 'Pausar';
    };
    lista.forEach(({ nome, viagem, texto }, n) => {
      const fala = novo('li');
      const frase = novo('blockquote');
      texto.split(/\s+/).forEach((palavra, i) => {
        const p = novo('span', '', palavra);
        p.style.setProperty('--i', i);
        frase.append(p, ' ');
      });
      const quem = novo('p');
      quem.append(novo('strong', '', nome), ` ${viagem}`);
      fala.append(frase, quem);
      falas.append(fala);

      const botao = novo('button');
      botao.type = 'button';
      const barra = novo('i');
      // O tempo de cada um acompanha o tamanho do texto.
      barra.style.setProperty('--tempo', `${Math.max(7, 3 + texto.split(/\s+/).length * 0.32)}s`);
      barra.addEventListener('animationend', () => mostrar((n + 1) % lista.length));
      botao.append(barra, novo('span', '', nome));
      // Quem escolhe um depoimento quer ler com calma: a troca para.
      botao.addEventListener('click', () => {
        mostrar(n);
        pausar(true);
      });
      nomes.append(botao);
    });
    pausa.addEventListener('click', () => pausar(!palco.classList.contains('pausado')));
    nomes.hidden = lista.length < 2;
    pausa.hidden = parado || lista.length < 2;
    new IntersectionObserver(([e]) => palco.classList.toggle('na-tela', e.isIntersecting), {
      threshold: 0.3,
    }).observe(palco);
    mostrar(0);
    palco.hidden = false;
  }
}
