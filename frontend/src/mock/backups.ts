import { Backup, PainelBackups, PALAVRA, Restauracao } from '../app/features/seguranca/privacidade';
import { proximoId } from './acessos';
import type { Banco, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';

const DIA = 86_400_000;
export type RestauracaoGravada = Omit<Restauracao, 'backupEm'>;

const hash = () =>
  [...crypto.getRandomValues(new Uint8Array(32))]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');

/** Execuções de exemplo: nenhuma cópia real existe na demonstração. */
export function backupsIniciais(): Backup[] {
  const madrugada = new Date();
  madrugada.setHours(3, 0, 0, 0);
  if (madrugada.getTime() > Date.now()) madrugada.setDate(madrugada.getDate() - 1);
  return Array.from({ length: 14 }, (_, i): Backup => {
    const inicio = new Date(madrugada.getTime() - (13 - i) * DIA);
    const falhou = i === 6;
    return {
      id: i + 1,
      tipo: inicio.getDay() === 0 ? 'SEMANAL' : 'DIARIO',
      inicio: inicio.toISOString(),
      fim: new Date(inicio.getTime() + 95_000).toISOString(),
      situacao: falhou ? 'FALHOU' : 'CONCLUIDO',
      tamanhoBanco: falhou ? 0 : 18_400_000 + i * 90_000,
      tamanhoArquivos: falhou ? 0 : 212_000_000 + i * 1_300_000,
      hash: falhou ? null : hash(),
      testadoEm: i === 3 ? new Date(inicio.getTime() + DIA / 2).toISOString() : null,
    };
  });
}

function painel(b: Banco): PainelBackups {
  const bons = b.backups.filter((x) => x.situacao === 'CONCLUIDO');
  const testes = bons.flatMap((x) => x.testadoEm ?? []).sort();
  return {
    backups: [...b.backups].reverse(),
    restauracoes: b.restauracoes
      .map((r) => ({ ...r, backupEm: b.backups.find((x) => x.id === r.backupId)!.inicio }))
      .reverse(),
    ultimo: bons.at(-1)?.fim ?? null,
    ultimoTeste: testes.at(-1) ?? null,
  };
}

/** Senha de novo e a palavra digitada: um clique distraído não basta. */
export function confirmarForte(
  u: UsuarioSimulado,
  corpo: { senha?: string; palavra?: string },
  palavra: string,
): void {
  if (corpo.senha !== u.senha) throw new Falha(400, 'senha_atual_incorreta');
  if (corpo.palavra !== palavra) throw new Falha(400, 'palavra_incorreta');
}

export function rotasBackups(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/backups(?:\/(\d+)\/(restauracao)|\/restauracoes\/(\d+))?$/.exec(url);
  if (!rota) return undefined;
  exigir('seguranca:ver');
  const agora = new Date().toISOString();
  if (!rota[1] && !rota[3]) {
    if (metodo === 'GET') return painel(b);
    if (metodo !== 'POST') return undefined;
    const ultimo = b.backups.at(-1);
    b.backups.push({
      id: proximoId(b.backups),
      tipo: 'MANUAL',
      inicio: agora,
      fim: agora,
      situacao: 'CONCLUIDO',
      tamanhoBanco: ultimo?.tamanhoBanco || 18_400_000,
      tamanhoArquivos: ultimo?.tamanhoArquivos || 212_000_000,
      hash: hash(),
      testadoEm: null,
    });
    return painel(b);
  }
  if (rota[1] && metodo === 'POST') {
    const x = b.backups.find((y) => y.id === Number(rota[1]));
    if (!x) throw new Falha(404, 'nao_encontrado');
    if (x.situacao !== 'CONCLUIDO') throw new Falha(409, 'backup_invalido');
    if (b.restauracoes.some((r) => r.situacao === 'SOLICITADA'))
      throw new Falha(409, 'restauracao_aberta');
    const e = corpo as { motivo: string; senha: string; palavra: string };
    exigirValido(e.motivo?.trim() && e.motivo.length <= 500);
    confirmarForte(u, e, PALAVRA.restaurar);
    // Nada é sobrescrito aqui: a cópia sobe em um banco separado e é conferida antes de qualquer troca.
    b.restauracoes.push({
      id: proximoId(b.restauracoes),
      backupId: x.id,
      motivo: e.motivo.trim(),
      situacao: 'SOLICITADA',
      em: agora,
      por: u.nome,
    });
    return painel(b);
  }
  if (rota[3] && metodo === 'DELETE') {
    const r = b.restauracoes.find((y) => y.id === Number(rota[3]));
    if (!r) throw new Falha(404, 'nao_encontrado');
    if (r.situacao !== 'SOLICITADA') throw new Falha(409, 'restauracao_encerrada');
    r.situacao = 'CANCELADA';
    return painel(b);
  }
  return undefined;
}
