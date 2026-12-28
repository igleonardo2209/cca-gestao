import { DadosAluno, Parentesco } from '../app/features/alunos/modelos';
import { hojeIso } from '../app/shared/formatos';
import { ENDERECO_VAZIO } from '../app/shared/modelos-pessoa';
import { Falha, semAcento } from './falha';

export const COLUNAS = [
  'Nome completo',
  'Data de nascimento',
  'CPF',
  'Telefone',
  'E-mail',
  'Data de entrada',
  'CEP',
  'Endereço',
  'Número',
  'Bairro',
  'Cidade',
  'Estado',
  'Responsável',
  'Parentesco',
  'Telefone do responsável',
  'E-mail do responsável',
];
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_LINHAS = 1000;
const PARENTESCO: Record<string, Parentesco> = {
  mae: 'MAE',
  pai: 'PAI',
  avo: 'AVO',
  tio: 'TIO',
  tia: 'TIO',
  irmao: 'IRMAO',
  irma: 'IRMAO',
  conjuge: 'CONJUGE',
  tutor: 'TUTOR',
  tutora: 'TUTOR',
};

export function lerData(v: unknown): string {
  if (v instanceof Date) return isNaN(v.getTime()) ? 'invalida' : v.toISOString().slice(0, 10);
  const t = String(v ?? '').trim();
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  return br ? `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}` : t;
}

/** Recebe as células da planilha, com o cabeçalho na primeira linha e colunas em qualquer ordem. */
export function interpretar(celulas: unknown[][]): { numero: number; dados: DadosAluno }[] {
  const cabecalho = (celulas[0] ?? []).map((c) =>
    semAcento(String(c ?? ''))
      .replace(/\*$/, '')
      .trim(),
  );
  const posicao = COLUNAS.map((c) => cabecalho.indexOf(semAcento(c)));
  const faltando = COLUNAS.slice(0, 2).filter((_, i) => posicao[i] < 0);
  if (faltando.length) throw new Falha(400, 'planilha_colunas', { colunas: faltando.join(', ') });
  const linhas = celulas
    .slice(1)
    .map((l, i) => ({ numero: i + 2, l }))
    .filter(({ l }) => l.some((c) => String(c ?? '').trim()));
  if (!linhas.length) throw new Falha(400, 'planilha_vazia');
  if (linhas.length > MAX_LINHAS) throw new Falha(400, 'planilha_grande');
  return linhas.map(({ numero, l }) => {
    const bruto = (i: number) => (posicao[i] < 0 ? null : l[posicao[i]]);
    const texto = (i: number) => String(bruto(i) ?? '').trim();
    // O Excel tira zeros à esquerda de CPF e CEP digitados como número.
    const numeroCom = (i: number, n: number) =>
      typeof bruto(i) === 'number' ? texto(i).padStart(n, '0') : texto(i);
    return {
      numero,
      dados: {
        nome: texto(0),
        nascimento: lerData(bruto(1)),
        cpf: numeroCom(2, 11),
        telefone: texto(3),
        email: texto(4),
        entrada: texto(5) ? lerData(bruto(5)) : hojeIso(),
        genero: '',
        observacao: '',
        endereco: {
          ...ENDERECO_VAZIO,
          cep: numeroCom(6, 8),
          logradouro: texto(7),
          numero: texto(8),
          bairro: texto(9),
          cidade: texto(10),
          uf: texto(11).toUpperCase(),
        },
        responsaveis: texto(12)
          ? [
              {
                responsavelId: null,
                nome: texto(12),
                telefone: texto(14),
                email: texto(15),
                parentesco: PARENTESCO[semAcento(texto(13))] ?? 'OUTRO',
                principal: true,
                recebeComunicados: true,
              },
            ]
          : [],
      },
    };
  });
}

export async function lerPlanilha(arquivo: File) {
  if (arquivo.size > MAX_BYTES) throw new Falha(400, 'planilha_grande');
  const { readSheet } = await import('read-excel-file/browser');
  let celulas: unknown[][];
  try {
    celulas = (await readSheet(arquivo)) as unknown[][];
  } catch {
    throw new Falha(400, 'planilha_ilegivel');
  }
  return interpretar(celulas);
}

export async function modeloPlanilha(): Promise<Blob> {
  const { default: escrever } = await import('write-excel-file/browser');
  const linha = (valores: string[], fontWeight?: 'bold') =>
    valores.map((value) => ({ value, type: String, fontWeight }));
  return escrever(
    [
      linha(COLUNAS, 'bold'),
      linha([
        'Aluno Exemplo',
        '15/03/2014',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        'Responsável Exemplo',
        'Mãe',
        '(11) 90000-0000',
        '',
      ]),
    ],
    { columns: COLUNAS.map((c) => ({ width: Math.max(14, c.length + 3) })) },
  ).toBlob();
}
