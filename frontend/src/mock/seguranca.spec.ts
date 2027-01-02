import {
  Acesso,
  AlertaSeguranca,
  ChaveDoisFatores,
  PainelSeguranca,
  RegistroAuditoria,
  SegurancaDaConta,
  SessaoAberta,
} from '../app/features/seguranca/modelos';
import pt from '../../public/i18n/pt-BR.json';
import { aparelhoAtual, conferirSessoes } from './acessos';
import { responder } from './api-simulada';
import { auditar, COLECOES, FORA, IGNORADOS, UNICOS_NOMES } from './auditoria';
import { Banco, bancoDeExemplos } from './dados';
import { codigoDe, conferirCodigo, passoDe, sha1 } from './totp';

let b: Banco;
const SENHA = 'demo-cca-2027';
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string, senha = SENHA) =>
  chamar<{ etapa?: string }>('POST', 'sessao', { email: `${conta}@demo.example`, senha });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const passar = (min: number) => vi.setSystemTime(Date.now() + min * 60_000);
const auditoria = () => {
  const l = chamar<RegistroAuditoria[]>('GET', 'seguranca/auditoria');
  return l;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-03-10T14:10:00'));
  b = bancoDeExemplos();
});
afterEach(() => vi.useRealTimers());

describe('código de 6 dígitos', () => {
  it('sha1 e código seguem os exemplos oficiais', () => {
    const hex = (t: string) =>
      [...sha1(new TextEncoder().encode(t))].map((x) => x.toString(16).padStart(2, '0')).join('');
    expect(hex('abc')).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(hex('a'.repeat(200))).toBe('e61cfffe0d9195a525fc6cf06ca2d77119c24a40');
    // RFC 6238, apêndice B, com 6 dígitos.
    const chave = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    for (const [s, codigo] of [
      [59, '287082'],
      [1111111109, '081804'],
      [1234567890, '005924'],
      [2000000000, '279037'],
      [20000000000, '353130'],
    ] as const)
      expect(codigoDe(chave, passoDe(s * 1000))).toBe(codigo);
  });
  it('aceita 30 s de diferença no relógio, mas não o mesmo código duas vezes', () => {
    const chave = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const p = passoDe();
    for (const d of [-1, 0, 1])
      expect(conferirCodigo(chave, codigoDe(chave, p + d), 0)).toBe(p + d);
    expect(conferirCodigo(chave, codigoDe(chave, p - 2), 0)).toBeNull();
    expect(conferirCodigo(chave, codigoDe(chave, p), p)).toBeNull();
  });
});

describe('verificação em duas etapas', () => {
  const ligar = () => {
    const { segredo, uri } = chamar<ChaveDoisFatores>('POST', 'conta/dois-fatores', {
      senha: SENHA,
    });
    expect(uri).toContain(`secret=${segredo}`);
    const { reservas } = chamar<{ reservas: string[] }>('PUT', 'conta/dois-fatores', {
      codigo: codigoDe(segredo),
    });
    passar(1);
    return { segredo, reservas };
  };

  it('pede o código depois da senha, e só então abre a sessão', () => {
    entrar('coordenacao');
    const { segredo } = ligar();
    chamar('DELETE', 'sessao');
    expect(entrar('coordenacao')).toEqual({ etapa: 'CODIGO' });
    expect(falha(() => chamar('GET', 'sessao'))).toBe('sessao_expirada');
    expect(falha(() => chamar('POST', 'sessao/codigo', { codigo: '000000' }))).toBe(
      'codigo_incorreto',
    );
    chamar('POST', 'sessao/codigo', { codigo: codigoDe(segredo) });
    expect(falha(() => chamar('GET', 'sessao'))).toBe('aceitou');
  });
  it('código de reserva vale uma vez; o prazo da segunda etapa é de 5 minutos', () => {
    entrar('coordenacao');
    const { segredo, reservas } = ligar();
    expect(new Set(reservas).size).toBe(8);
    const usar = (codigo: string) => {
      entrar('coordenacao');
      return falha(() => chamar('POST', 'sessao/codigo', { codigo }));
    };
    expect(usar(reservas[0])).toBe('aceitou');
    expect(usar(reservas[0])).toBe('codigo_incorreto');
    entrar('coordenacao');
    passar(6);
    expect(falha(() => chamar('POST', 'sessao/codigo', { codigo: codigoDe(segredo) }))).toBe(
      'codigo_vencido',
    );
  });
  it('código errado também bloqueia na quinta vez', () => {
    entrar('coordenacao');
    ligar();
    entrar('coordenacao');
    const tentar = () => falha(() => chamar('POST', 'sessao/codigo', { codigo: '000000' }));
    expect([1, 2, 3, 4, 5].map(tentar)).toEqual([
      ...Array(4).fill('codigo_incorreto'),
      'conta_bloqueada',
    ]);
  });
  it('ligar e desligar exigem a senha; a direção desliga para quem perdeu o celular', () => {
    entrar('coordenacao');
    expect(falha(() => chamar('POST', 'conta/dois-fatores', { senha: 'x' }))).toBe(
      'senha_atual_incorreta',
    );
    ligar();
    expect(falha(() => chamar('POST', 'conta/dois-fatores/desligar', { senha: 'x' }))).toBe(
      'senha_atual_incorreta',
    );
    entrar('secretaria');
    expect(
      falha(() => chamar('POST', 'usuarios/5/dois-fatores/desligar', { senha: 'demo-cca-2027' })),
    ).toBe('sem_permissao');
    entrar('direcao');
    expect(
      chamar('POST', 'usuarios/5/dois-fatores/desligar', { senha: 'demo-cca-2027' }),
    ).toMatchObject({ doisFatores: false });
    expect(
      falha(() => chamar('POST', 'usuarios/4/dois-fatores/desligar', { senha: 'demo-cca-2027' })),
    ).toBe('proprio_acesso');
    expect(entrar('coordenacao')).not.toHaveProperty('etapa');
  });
});

describe('sessões', () => {
  const minhas = () => chamar<SegurancaDaConta>('GET', 'conta/seguranca').sessoes;
  it('cada pessoa vê e encerra só as próprias; a direção, todas', () => {
    entrar('professor');
    expect(minhas().map((s) => s.atual)).toEqual([true, false]);
    const outra = b.sessoes.find((s) => s.colaboradorId === 5)!.id;
    expect(falha(() => chamar('DELETE', `conta/sessoes/${outra}`))).toBe('nao_encontrado');
    expect(falha(() => chamar('DELETE', `conta/sessoes/${b.sessaoId}`))).toBe('sessao_atual');
    chamar('DELETE', 'conta/sessoes');
    expect(minhas()).toHaveLength(1);
    expect(falha(() => chamar('GET', 'seguranca/sessoes'))).toBe('sem_permissao');
    entrar('direcao');
    chamar('DELETE', `seguranca/sessoes/${outra}`);
    expect(chamar<SessaoAberta[]>('GET', 'seguranca/sessoes').map((s) => s.id)).not.toContain(
      outra,
    );
  });
  it('trocar a senha tira a pessoa dos outros aparelhos; nova senha da direção, de todos', () => {
    entrar('professor');
    chamar('PUT', 'conta/senha', { atual: SENHA, nova: 'outra senha comprida' });
    expect(minhas()).toHaveLength(1);
    entrar('direcao');
    chamar('POST', 'usuarios/1/senha', { senha: 'demo-cca-2027' });
    expect(b.sessoes.some((s) => s.colaboradorId === 1)).toBe(false);
  });
  it('vence sem uso e, mesmo em uso, depois de 12 horas', () => {
    entrar('direcao');
    passar(59);
    conferirSessoes(b, true);
    passar(59);
    conferirSessoes(b, false);
    expect(falha(() => chamar('GET', 'sessao'))).toBe('aceitou');
    passar(2);
    conferirSessoes(b, true);
    expect(falha(() => chamar('GET', 'sessao'))).toBe('sessao_expirada');
    entrar('direcao');
    for (let i = 0; i < 25; i++) {
      passar(30);
      conferirSessoes(b, true);
    }
    expect(falha(() => chamar('GET', 'sessao'))).toBe('sessao_expirada');
  });
  it('reconhece os aparelhos comuns', () => {
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
    expect(aparelhoAtual(iphone)).toBe('Safari · iPhone');
    expect(aparelhoAtual('Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537 Edg/140')).toBe(
      'Edge · Windows',
    );
    expect(aparelhoAtual('')).toBe('Navegador');
  });
});

describe('acessos e alertas', () => {
  const alertas = () => {
    entrar('direcao');
    return chamar<PainelSeguranca>('GET', 'seguranca').alertas.filter((a) => !a.tratado);
  };
  it('registra entradas e erros, sem guardar o que foi digitado', () => {
    falha(() => chamar('POST', 'sessao', { email: 'minha-senha-secreta', senha: 'x' }));
    falha(() => entrar('professor', 'errada'));
    entrar('direcao');
    const l = chamar<Acesso[]>('GET', 'seguranca/acessos');
    expect(l.slice(0, 3).map((a) => [a.evento, a.quem])).toEqual([
      ['ENTROU', 'Helena Prado'],
      ['SENHA_ERRADA', 'Daniel Nunes'],
      ['CONTA_INEXISTENTE', ''],
    ]);
    expect(JSON.stringify(b)).not.toContain('minha-senha-secreta');
  });
  it('barra quem testa muitas contas do mesmo aparelho, e libera depois', () => {
    for (let i = 0; i < 10; i++) falha(() => entrar(`pessoa${i}`));
    expect(falha(() => entrar('direcao'))).toBe('muitas_tentativas');
    passar(16);
    expect(alertas().map((a) => a.tipo)).toEqual(['RAJADA_LOGIN']);
  });
  it('conta bloqueada e recusas repetidas viram alerta, uma vez só', () => {
    for (let i = 0; i < 5; i++) falha(() => entrar('professor', 'errada'));
    entrar('secretaria');
    for (let i = 0; i < 8; i++) falha(() => chamar('GET', 'usuarios'));
    expect(alertas().map((a) => a.tipo)).toEqual(['ACESSOS_NEGADOS', 'CONTA_BLOQUEADA']);
  });
  it('tratar um alerta exige conclusão e não se repete', () => {
    entrar('secretaria');
    for (let i = 0; i < 5; i++) falha(() => chamar('GET', 'usuarios'));
    const [a] = alertas();
    const tratar = (conclusao: string) =>
      chamar<AlertaSeguranca>('PUT', `seguranca/alertas/${a.id}`, { conclusao });
    expect(falha(() => tratar(' '))).toBe('dados_invalidos');
    expect(tratar('Foi engano.').tratado).toMatchObject({ por: 'Helena Prado' });
    expect(falha(() => tratar('De novo'))).toBe('alerta_tratado');
  });
  it('abrir fichas demais em pouco tempo vira alerta', () => {
    entrar('secretaria');
    const base = b.alunos[0];
    for (let i = 0; i < 40; i++) {
      b.alunos.push({ ...structuredClone(base), id: 900 + i, codigo: `X${i}`, percursos: [] });
      chamar('GET', `alunos/${900 + i}`);
    }
    expect(alertas().map((x) => x.tipo)).toEqual(['MUITAS_CONSULTAS']);
  });
});

describe('auditoria', () => {
  it('toda parte do banco é auditada ou está fora de propósito', () => {
    const conhecidas = [...Object.keys(COLECOES), ...UNICOS_NOMES, ...FORA];
    expect(Object.keys(b).filter((k) => !conhecidas.includes(k))).toEqual([]);
  });
  it('guarda antes e depois, com contato mascarado e endereço oculto', () => {
    entrar('secretaria');
    const a = chamar<Record<string, unknown>>('GET', 'alunos/3');
    chamar('PUT', 'alunos/3', {
      ...a,
      nome: 'Camila Teixeira Alves',
      cpf: '52998224725',
      endereco: { ...(a['endereco'] as object), logradouro: 'Rua Secreta' },
    });
    entrar('direcao');
    const [r] = auditoria();
    expect(r).toMatchObject({
      acao: 'ALTEROU',
      modulo: 'alunos',
      por: 'Lívia Rocha',
      registro: 'Camila Teixeira Alves (CCA0003)',
      rota: '/alunos/3',
    });
    expect(r.campos).toContainEqual({
      campo: 'nome',
      de: 'Camila Teixeira',
      para: 'Camila Teixeira Alves',
    });
    expect(r.campos.find((c) => c.campo === 'cpf')!.para).toBe('•••.•••.•••-25');
    expect(r.campos.find((c) => c.campo === 'endereco')).toMatchObject({ oculto: true });
    const guardado = JSON.stringify(b.auditoria);
    for (const x of ['52998224725', 'Rua Secreta']) expect(guardado).not.toContain(x);
  });
  it('a ficha aberta fica registrada, uma vez a cada 10 minutos', () => {
    entrar('secretaria');
    chamar('GET', 'alunos/2');
    chamar('GET', 'alunos/2');
    passar(11);
    chamar('GET', 'alunos/2');
    chamar('POST', 'relatorios/alunos', {});
    expect(b.auditoria.map((r) => [r.acao, r.modulo])).toEqual([
      ['CONSULTOU', 'alunos'],
      ['CONSULTOU', 'alunos'],
      ['CONSULTOU', 'relatorios'],
    ]);
  });
  it('permissões, configurações e transferências mostram o que mudou', () => {
    entrar('direcao');
    const p = chamar<{ alcance: string; permissoes: string[] }>('GET', 'permissoes/SECRETARIA');
    chamar('PUT', 'permissoes/SECRETARIA', {
      ...p,
      permissoes: p.permissoes.filter((x) => x !== 'mural:ver'),
    });
    expect(auditoria()[0]).toMatchObject({
      modulo: 'usuarios',
      registro: 'SECRETARIA',
      campos: [{ campo: 'permissoes', de: 'mural:ver', para: null }],
    });
    b.auditoria = [];
    const t = b.turmas.find((x) => x.vinculos.some((v) => !v.fim))!;
    const quem = t.vinculos.find((v) => !v.fim)!;
    const cod = b.alunos.find((a) => a.id === quem.alunoId)!.codigo;
    const antes = b.turmas.length;
    chamar('DELETE', `turmas/${t.id}/alunos/${quem.alunoId}`);
    expect(b.turmas).toHaveLength(antes);
    expect(auditoria()[0].campos).toContainEqual({ campo: 'vinculos', de: cod, para: null });
  });
  it('mudar uma nota mostra a nota antiga e a nova', () => {
    entrar('direcao');
    const antes = structuredClone(b);
    const n = b.notas[0];
    const velha = n.tentativas[0].valor;
    n.tentativas[0].valor = 1;
    auditar(b, antes, b.usuarios[0]);
    const cod = b.alunos.find((a) => a.id === n.alunoId)!.codigo;
    expect(auditoria()).toHaveLength(1);
    expect(auditoria()[0]).toMatchObject({ modulo: 'avaliacoes', acao: 'ALTEROU' });
    expect(auditoria()[0].registro).toContain(cod);
    expect(auditoria()[0].registro).not.toContain('undefined');
    expect(auditoria()[0].campos).toEqual([{ campo: 'tentativas', de: String(velha), para: '1' }]);
  });
  it('gravação recusada não aparece; senha nunca aparece', () => {
    entrar('direcao');
    falha(() => chamar('PUT', 'alunos/3', { nome: '' }));
    expect(b.auditoria).toEqual([]);
    chamar('PUT', 'conta/senha', { atual: SENHA, nova: 'uma senha muito nova' });
    expect(b.auditoria[0].campos).toEqual([{ campo: 'senha', de: null, para: null, oculto: true }]);
  });
  it('só a direção consulta, e ninguém altera', () => {
    entrar('coordenacao');
    expect(falha(() => auditoria())).toBe('sem_permissao');
    entrar('direcao');
    for (const m of ['POST', 'PUT', 'DELETE'])
      expect(falha(() => chamar(m, 'seguranca/auditoria'))).toBe('nao_encontrado');
  });
  it('todo campo auditado tem texto', () => {
    const textos = (pt as unknown as Record<string, Record<string, string>>)['auditoria'] ?? {};
    const nomes = new Set<string>();
    const juntar = (x: object) => Object.keys(x).forEach((k) => nomes.add(k));
    for (const parte of Object.keys(COLECOES))
      (b as unknown as Record<string, object[]>)[parte].forEach(juntar);
    juntar(b.parametros);
    Object.values(b.configuracao).forEach(juntar);
    Object.values(b.cargos).forEach(juntar);
    expect([...nomes].filter((k) => !IGNORADOS.has(k) && !textos[`c_${k}`])).toEqual([]);
  });
});
