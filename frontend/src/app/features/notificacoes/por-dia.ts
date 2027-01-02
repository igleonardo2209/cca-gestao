import { hojeIso, somarDias } from '../../shared/formatos';
import { Notificacao } from './modelos';

export interface GrupoDoDia {
  nome: 'HOJE' | 'ONTEM' | 'SEMANA' | 'ANTES';
  itens: Notificacao[];
}

/** Separa por dia, no horário da pessoa, sem mudar a ordem. Grupo vazio não aparece. */
export function porDia(itens: Notificacao[], hoje = hojeIso()): GrupoDoDia[] {
  const nomeDe = (n: Notificacao): GrupoDoDia['nome'] => {
    const dia = hojeIso(new Date(n.em));
    if (dia >= hoje) return 'HOJE';
    if (dia === somarDias(hoje, -1)) return 'ONTEM';
    return dia > somarDias(hoje, -7) ? 'SEMANA' : 'ANTES';
  };
  return (['HOJE', 'ONTEM', 'SEMANA', 'ANTES'] as const)
    .map((nome) => ({ nome, itens: itens.filter((n) => nomeDe(n) === nome) }))
    .filter((g) => g.itens.length);
}
