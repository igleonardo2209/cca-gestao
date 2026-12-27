export interface Endereco {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}
export const ENDERECO_VAZIO: Endereco = {
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};
export const UFS =
  'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

export function enderecoTexto(e: Endereco): string {
  const rua = [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', ');
  const cidade = [e.cidade, e.uf].filter(Boolean).join('/');
  return [rua, e.bairro, cidade].filter(Boolean).join(' · ');
}

/** Horário semanal. 1 = segunda … 6 = sábado. */
export interface Horario {
  dia: number;
  inicio: string;
  fim: string;
}
export const DIAS = [1, 2, 3, 4, 5, 6] as const;

/** Um fato na linha do tempo. O texto vem de `movimentos.<tipo>`, preenchido com `dados`. */
export interface Movimento {
  tipo: string;
  dados: Record<string, string>;
  em: string;
  por: string;
}
