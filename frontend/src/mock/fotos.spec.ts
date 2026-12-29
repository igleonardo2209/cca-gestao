import { Sessao } from '../app/core/modelos';
import { Aluno } from '../app/features/alunos/modelos';
import { Mural } from '../app/features/mural/modelos';
import { responder } from './api-simulada';
import { Banco, bancoDeExemplos } from './dados';

const IMAGEM = 'data:image/jpeg;base64,/9j/4AAQ';
let b: Banco;
const chamar = <T>(metodo: string, url: string, corpo: unknown = null) =>
  responder(b, metodo, `/api/${url}`, corpo) as T;
const entrar = (conta: string) =>
  chamar<Sessao>('POST', 'sessao', { email: `${conta}@demo.example`, senha: 'demo-cca-2027' });
const falha = (acao: () => unknown): string => {
  try {
    acao();
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? String(e);
  }
  return 'aceitou';
};
const enviar = (dono: string, id: number, imagem = IMAGEM) =>
  chamar<{ foto: number }>('PUT', `fotos/${dono}/${id}`, { imagem });

beforeEach(() => {
  b = bancoDeExemplos();
  entrar('direcao');
});

describe('fotos', () => {
  it('troca muda a versão, aparece no cadastro e fica no histórico', () => {
    const primeira = enviar('alunos', 1).foto;
    const segunda = enviar('alunos', 1).foto;
    expect(segunda).toBeGreaterThan(primeira);
    const a = chamar<Aluno>('GET', 'alunos/1');
    expect(a.foto).toBe(segunda);
    expect(a.movimentos.at(-1)!.tipo).toBe('FOTO');
    expect(b.fotos).toHaveLength(1);
    expect(chamar('GET', 'fotos/alunos/1')).toBe(IMAGEM);
    chamar('DELETE', 'fotos/alunos/1');
    expect(chamar<Aluno>('GET', 'alunos/1').foto).toBe(0);
    expect(falha(() => chamar('GET', 'fotos/alunos/1'))).toBe('nao_encontrado');
  });
  it('editar o cadastro não perde a foto', () => {
    const { foto } = enviar('alunos', 1);
    chamar('PUT', 'alunos/1', chamar<Aluno>('GET', 'alunos/1'));
    expect(chamar<Aluno>('GET', 'alunos/1').foto).toBe(foto);
  });
  it('só aceita imagem JPEG de tamanho razoável', () => {
    for (const ruim of [
      'data:image/svg+xml;base64,PHN2Zz4=',
      'https://exemplo.test/foto.jpg',
      IMAGEM + 'A'.repeat(300_000),
    ])
      expect(falha(() => enviar('alunos', 1, ruim))).toBe('dados_invalidos');
    expect(b.fotos).toHaveLength(0);
  });
  it('cada pessoa troca a própria foto, e só quem edita o cadastro troca a dos outros', () => {
    const eu = entrar('professor').colaboradorId;
    const { foto } = enviar('equipe', eu);
    expect(chamar<Sessao>('GET', 'sessao').foto).toBe(foto);
    expect(falha(() => enviar('equipe', 4))).toBe('sem_permissao');
    const { pessoas } = chamar<Mural>('GET', 'mural');
    const meuAluno = pessoas.find((p) => p.grupo === 'ALUNO')!;
    expect(falha(() => enviar('alunos', meuAluno.id))).toBe('sem_permissao');
  });
  it('professor não abre a foto de aluno que não é dele', () => {
    entrar('professor');
    const meus = new Set(
      chamar<Mural>('GET', 'mural')
        .pessoas.filter((p) => p.grupo === 'ALUNO')
        .map((p) => p.id),
    );
    const outro = b.alunos.find((a) => a.situacao === 'ATIVO' && !meus.has(a.id))!.id;
    entrar('direcao');
    enviar('alunos', outro);
    enviar('alunos', [...meus][0]);
    entrar('professor');
    expect(falha(() => chamar('GET', `fotos/alunos/${outro}`))).toBe('nao_encontrado');
    expect(chamar('GET', `fotos/alunos/${[...meus][0]}`)).toBe(IMAGEM);
  });
});

describe('mural', () => {
  it('mostra quem está ativo, sem dado de contato', () => {
    const inativo = b.alunos.find((a) => a.situacao !== 'ATIVO')!;
    const { pessoas } = chamar<Mural>('GET', 'mural');
    expect(pessoas.some((p) => p.dono === 'alunos' && p.id === inativo.id)).toBe(false);
    expect(pessoas.filter((p) => p.dono === 'alunos')).toHaveLength(
      b.alunos.filter((a) => a.situacao === 'ATIVO').length,
    );
    expect(Object.keys(pessoas[0]).sort()).toEqual(
      ['detalhe', 'dono', 'foto', 'grupo', 'id', 'nome', 'turmaIds'].sort(),
    );
  });
  it('sem permissão de ver alunos, o cargo vê só a equipe', () => {
    b.cargos.SECRETARIA.permissoes = ['mural:ver'];
    entrar('secretaria');
    const { pessoas } = chamar<Mural>('GET', 'mural');
    expect(pessoas.length).toBeGreaterThan(0);
    expect(pessoas.every((p) => p.dono === 'equipe')).toBe(true);
    b.cargos.SECRETARIA.permissoes = [];
    expect(falha(() => chamar('GET', 'mural'))).toBe('sem_permissao');
  });
});
