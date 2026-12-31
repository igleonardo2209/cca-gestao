// O que se move ao rolar a página (escola e CCA Abroad) e o palco dos depoimentos (D136).
{
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cada peça entra uma vez, quando chega à tela. Sem este código, tudo aparece parado.
  const pecas = document.querySelectorAll('.passeio, .abroad-topo, .etapas li, .foto');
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

  // Passeio pela escola: o ambiente apontado, tocado ou focado se abre.
  const ambientes = [...document.querySelectorAll('.passeio button')];
  for (const b of ambientes) {
    const abrir = () => {
      for (const x of ambientes) {
        x.classList.toggle('vez', x === b);
        x.setAttribute('aria-pressed', String(x === b));
      }
    };
    b.addEventListener('click', abrir);
    b.addEventListener('focus', abrir);
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && abrir());
  }

  const lista = window.CCA_DEPOIMENTOS ?? [];
  const palco = document.getElementById('depoimentos');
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
      const arquivo = /Chile|Santiago/.test(lista[n].viagem)
        ? 'santiago-certificado'
        : 'londres-certificado';
      for (const f of fotos) f.classList.toggle('vez', f.dataset.foto === arquivo);
    };
    const pausar = (sim) => {
      palco.classList.toggle('pausado', sim);
      pausa.textContent = sim ? 'Continuar' : 'Pausar';
    };
    lista.forEach(({ nome, viagem, texto }, n) => {
      const fala = novo('li');
      const frase = novo('blockquote');
      // A primeira frase vem em destaque, palavra por palavra; o resto surge em seguida.
      const [abre] = /^.*?[.!?](?=\s|$)|^.*/s.exec(texto);
      const destaque = novo('strong');
      abre.split(/\s+/).forEach((palavra, i) => {
        const p = novo('span', '', palavra);
        p.style.setProperty('--i', i);
        destaque.append(p, ' ');
      });
      frase.append(destaque);
      const resto = texto.slice(abre.length).trim();
      if (resto) frase.append(novo('em', '', resto));
      const quem = novo('p');
      quem.append(novo('strong', '', nome), ` ${viagem}`);
      fala.append(frase, quem);
      falas.append(fala);

      const botao = novo('button');
      botao.type = 'button';
      const barra = novo('i');
      // O tempo de cada um acompanha o tamanho do texto.
      barra.style.setProperty('--tempo', `${Math.max(7, 2.5 + texto.split(/\s+/).length * 0.28)}s`);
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
