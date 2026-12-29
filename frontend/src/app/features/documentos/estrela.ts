/** Pontos de uma estrela de cinco pontas, para `polygon`. */
export const estrela = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5;
    const raio = i % 2 ? r * 0.4 : r;
    return `${(x + raio * Math.sin(a)).toFixed(2)},${(y - raio * Math.cos(a)).toFixed(2)}`;
  }).join(' ');
