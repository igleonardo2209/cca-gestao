/* Sugestão de curso conforme as respostas. As faixas das crianças são sugestão, a conferir pela escola. */
window.CCA_CURSO = ({ quem, idioma, antes }) => {
  const nivela = 'Um nivelamento mostra o livro certo para você.';
  if (idioma === 'espanhol') {
    if (quem === 'pequena' || quem === 'crianca')
      return {
        nome: 'Espanhol',
        texto: 'Converse com a escola sobre a turma certa para a idade da criança.',
      };
    return antes === 'nunca'
      ? {
          nome: 'Espacio Joven A1',
          texto: 'Começa do zero e segue por cinco livros, até o nível B1.',
        }
      : { nome: 'Espacio Joven', texto: `São cinco livros, do A1 ao B1. ${nivela}` };
  }
  if (quem !== 'adulto') {
    const [nome, texto] = {
      pequena: ['Pippa and Pop', 'Para os menores, com atividades e sem prova.'],
      crianca: ['Guess What', 'Com atividades no livro e apresentações da turma.'],
      maior: ['Global Changer', 'Para quem já quer ir além, em três livros.'],
    }[quem];
    return {
      nome,
      texto: antes === 'nunca' ? texto : `${texto} ${nivela.replace('você', 'a criança')}`,
    };
  }
  if (antes === 'nunca')
    return {
      nome: 'Interchange Intro',
      texto: 'Começa do zero e segue por seis livros, até o Passages 2.',
    };
  if (antes === 'pouco') return { nome: 'Interchange', texto: `São quatro livros. ${nivela}` };
  return {
    nome: 'Interchange ou Passages',
    texto: `Para quem já conversa e quer ir mais longe. ${nivela}`,
  };
};
