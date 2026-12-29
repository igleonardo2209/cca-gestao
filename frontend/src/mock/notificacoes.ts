import { Central, TipoAviso, TIPOS_OPCIONAIS } from '../app/features/notificacoes/modelos';
import { hojeIso, somarDias } from '../app/shared/formatos';
import { avisar, Aviso, darBaixa, pessoas } from './avisar';
import { eventosEntre } from './calendario';
import { chaveComunicado, comunicadosPara } from './comunicados';
import { Banco, permissoesDe, UsuarioSimulado } from './dados';
import { exigirValido, Falha } from './falha';
import { emRisco } from './painel';
import { pendencias } from './planejamento';
import { turmasVisiveis } from './turmas';

/** Na tela aparecem as últimas; as anteriores continuam guardadas. */
const MAX_NA_TELA = 200;

/**
 * Avisos que dependem do dia, e não de alguém agir. No sistema real é uma rotina do servidor;
 * aqui, a conferência acontece quando a pessoa consulta a central.
 */
function conferirDoDia(b: Banco, u: UsuarioSimulado): void {
  const minhas = b.notificacoes.filter((n) => n.colaboradorId === u.colaboradorId);
  const ja = new Set(minhas.flatMap((n) => n.chaves));
  const novo = (aviso: Aviso) => avisar(b, pessoas(u.colaboradorId), aviso);
  const permissoes = permissoesDe(b, u);

  for (const c of [...comunicadosPara(b, u)].reverse()) {
    const chave = chaveComunicado(c.id);
    if (ja.has(chave) || c.leituras.some((l) => l.colaboradorId === u.colaboradorId)) continue;
    novo({
      tipo: 'COMUNICADO',
      texto: c.prioridade === 'URGENTE' ? 'COMUNICADO_URGENTE' : 'COMUNICADO',
      dados: { titulo: c.titulo },
      rota: `/comunicados/${c.id}`,
      chaves: [chave],
    });
  }

  const hoje = hojeIso();
  const amanha = somarDias(hoje, 1);
  if ('calendario:ver' in permissoes)
    for (const e of eventosEntre(b, u, hoje, amanha)) {
      // A data entra na chave: evento remarcado avisa de novo.
      const chaves = [`evento:${e.id}`, `evento:${e.id}:${e.inicio}`];
      if (!e.id || e.inicio < hoje || ja.has(chaves[1])) continue;
      novo({
        tipo: 'EVENTO',
        texto: e.horaInicio ? 'EVENTO_HORA' : 'EVENTO',
        dados: { titulo: e.titulo, data: e.inicio, hora: e.horaInicio },
        rota: `/calendario/evento/${e.id}`,
        chaves,
      });
    }

  if ('notas:lancar' in permissoes)
    for (const a of emRisco(b, turmasVisiveis(b, u))) {
      const { ciclo } = b.turmas.find((t) => t.id === a.turmaId)!;
      const chaveDe = (m: string) => `risco:${a.alunoId}:${a.turmaId}:${ciclo}:${m}`;
      // Nota ainda não lançada já aparece nas pendências; aqui só o que pede atenção ao aluno.
      const motivos = a.motivos.filter((m) => m !== 'PENDENTES' && !ja.has(chaveDe(m)));
      if (!motivos.length) continue;
      novo({
        tipo: 'ACADEMICO',
        texto: 'RISCO',
        dados: { aluno: a.nome, turma: a.turma, motivos: motivos.join(',') },
        rota: `/alunos/${a.alunoId}`,
        chaves: motivos.map(chaveDe),
      });
    }

  // Só para quem planeja, das próprias turmas. Coordenação e direção acompanham pelo quadro de pendências.
  if (permissoes['planejamento:editar'] === 'PROPRIAS_TURMAS') {
    const minhas = pendencias(b, turmasVisiveis(b, u), u).faltam.filter((f) => f.podePlanejar);
    const faltam = minhas.flatMap((f) =>
      f.datas.filter((d) => d <= amanha).map((data) => ({ ...f, data })),
    );
    const chaveDe = (turmaId: number, data: string) => `falta-plano:${turmaId}:${data}`;
    const abertas = new Set(faltam.map((f) => chaveDe(f.turmaId, f.data)));
    for (const chave of ja)
      if (chave.startsWith('falta-plano:') && !abertas.has(chave))
        darBaixa(b, chave, pessoas(u.colaboradorId));
    for (const f of faltam)
      if (!ja.has(chaveDe(f.turmaId, f.data)))
        novo({
          tipo: 'PLANEJAMENTO',
          texto: 'SEM_PLANO',
          dados: { turma: f.turma, data: f.data },
          rota: `/planejamento/${f.turmaId}/${f.data}`,
          chaves: [chaveDe(f.turmaId, f.data)],
        });
  }
}

function central(b: Banco, u: UsuarioSimulado): Central {
  const minhas = b.notificacoes.filter((n) => n.colaboradorId === u.colaboradorId);
  return {
    naoLidas: minhas.filter((n) => !n.lida).length,
    itens: minhas
      .slice(-MAX_NA_TELA)
      .reverse()
      .map(({ colaboradorId: _c, chaves: _k, ...n }) => n),
    desligados: u.avisosDesligados ?? [],
  };
}

export function rotasNotificacoes(
  b: Banco,
  metodo: string,
  url: string,
  corpo: unknown,
  _exigir: (p: string) => void,
  u: UsuarioSimulado,
): unknown {
  const rota = /^\/api\/notificacoes(?:\/(\d+|lidas|preferencias))?$/.exec(url);
  if (!rota) return undefined;
  const minhas = b.notificacoes.filter((n) => n.colaboradorId === u.colaboradorId);
  switch (`${metodo} ${rota[1] ?? ''}`) {
    case 'GET ':
      conferirDoDia(b, u);
      break;
    case 'POST lidas':
      minhas.forEach((n) => (n.lida = true));
      break;
    case 'PUT preferencias': {
      const { desligados } = corpo as { desligados: TipoAviso[] };
      exigirValido(
        Array.isArray(desligados) && desligados.every((t) => TIPOS_OPCIONAIS.includes(t)),
      );
      u.avisosDesligados = [...new Set(desligados)];
      break;
    }
    default: {
      if (metodo !== 'PUT' || !Number(rota[1])) return undefined;
      const n = minhas.find((x) => x.id === Number(rota[1]));
      if (!n) throw new Falha(404, 'nao_encontrado');
      const { lida } = corpo as { lida: boolean };
      exigirValido(typeof lida === 'boolean');
      n.lida = lida;
    }
  }
  return central(b, u);
}
