import { HttpErrorResponse } from '@angular/common/http';
import { ErroApi, resumoDoErro, telaSemNumeros } from './erros';

describe('registro de erros em produção', () => {
  const pessoal = 'Bruno Sales, CPF 529.982.247-25, (11) 98888-7777';
  it.each([
    ['erro comum', new Error(pessoal)],
    ['mensagem de várias linhas', new TypeError(`falhou\n${pessoal}\nbruno@exemplo.com`)],
    ['texto solto', pessoal],
    ['promessa rejeitada', { rejection: new Error(pessoal) }],
    ['resposta da API', new ErroApi({ status: 409, codigo: 'conflito', dados: { nome: pessoal } })],
    [
      'falha HTTP',
      new HttpErrorResponse({ status: 500, url: `/x?nome=${pessoal}`, error: { nome: pessoal } }),
    ],
  ])('%s não leva dados pessoais', (_, erro) => {
    const registro = JSON.stringify(resumoDoErro(erro));
    for (const dado of ['Bruno', '529', '98888', 'exemplo.com'])
      expect(registro).not.toContain(dado);
  });
  it('mantém o que ajuda a investigar', () => {
    expect(resumoDoErro(new ErroApi({ status: 409, codigo: 'conflito' }))).toMatchObject({
      codigo: 'conflito',
    });
    expect(resumoDoErro(new TypeError('x'))).toMatchObject({ tipo: 'TypeError' });
    const e = new Error(pessoal);
    e.stack = `Error: ${pessoal}\n at x (https://portal.exemplo/chunk-AB_1.js:2:345)`;
    expect(resumoDoErro(e).onde).toEqual(['chunk-AB_1.js:2:345']);
  });
  it('a tela vai sem números nem datas', () => {
    expect(telaSemNumeros('/frequencia/1/2027-03-10')).toBe('/frequencia/n/n');
    expect(telaSemNumeros('/alunos/12/editar')).toBe('/alunos/n/editar');
  });
});
