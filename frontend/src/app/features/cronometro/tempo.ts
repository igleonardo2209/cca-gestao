/** 9:05, 45:00 ou 1:30:00. */
export function relogio(segundos: number): string {
  const s = Math.max(0, Math.ceil(segundos));
  const dois = (n: number) => String(n).padStart(2, '0');
  const horas = Math.floor(s / 3600);
  const minutos = Math.floor((s % 3600) / 60);
  return (horas ? `${horas}:${dois(minutos)}` : String(minutos)) + `:${dois(s % 60)}`;
}
