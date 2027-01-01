// Movimento do site inteiro: cada peça entra uma vez, quando chega à tela (D137).
// Sem este código, ou para quem pediu menos movimento, tudo aparece parado.
{
  const PECAS = [
    ':is(.titulo, .escola-chamada, .abroad-grupos, .diploma, .duas, .perguntas, .convite) :is(h2, h3)',
    '.titulo p, .escola-chamada .botao, .diploma img, .diploma p',
    '#escolha fieldset, .resultado, .curso, .escada',
    '.slogan-texto > *, .globo',
    '.frases li, .jeitos article, .passeio, .equipe-cca > img',
    '.abroad-topo, .etapas li, .foto',
    '.duas p, .lista li, .duas > figure, .barras',
    '.passos, .passos li, .aviao-rota',
    '.perguntas img, details, address, .onde .botao, .horas',
    '.convite > p, .convite > dl, .convite > img, #mensagem, .paineis article',
  ].join();
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!parado) {
    const entrada = new IntersectionObserver(
      (l) => {
        const novas = l.filter((e) => e.isIntersecting);
        // As peças que chegam juntas entram uma após a outra.
        novas.forEach(({ target }, i) => {
          target.style.setProperty('--i', Math.min(i, 6));
          target.classList.add('chegou');
          entrada.unobserve(target);
        });
      },
      // Tudo o que ficou para cima conta como visto. Sem isso, a peça que passa entre dois quadros,
      // numa rolagem rápida ou num pulo do menu, não gera aviso e fica escondida.
      { rootMargin: '1000000px 0px -10%' },
    );
    for (const p of document.querySelectorAll(PECAS)) {
      p.classList.add('entra');
      entrada.observe(p);
    }

    // A sugestão de curso troca com movimento, só quando muda.
    const resultado = document.getElementById('resultado');
    let antes = resultado.textContent;
    document.getElementById('escolha').addEventListener('change', () => {
      if (resultado.textContent === antes) return;
      antes = resultado.textContent;
      [...resultado.children].forEach((e, i) =>
        e.animate([{ opacity: 0, transform: 'translateY(16px)' }, {}], {
          duration: 450,
          delay: i * 60,
          easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
          fill: 'backwards',
        }),
      );
    });
  }
}
