/** Bom dia das 5h ao meio-dia, boa tarde até as 18h e boa noite no resto. */
export function saudacao(hora = new Date().getHours()): 'bom_dia' | 'boa_tarde' | 'boa_noite' {
  if (hora >= 5 && hora < 12) return 'bom_dia';
  return hora >= 12 && hora < 18 ? 'boa_tarde' : 'boa_noite';
}
