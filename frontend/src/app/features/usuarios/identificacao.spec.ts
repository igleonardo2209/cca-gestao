import { FormGroup } from '@angular/forms';
import { camposDeIdentificacao, sugerirUsuario } from './identificacao';

describe('como a pessoa entra', () => {
  it('pede um dos dois e aceita qualquer um', () => {
    const f = new FormGroup(camposDeIdentificacao());
    f.updateValueAndValidity();
    f.controls.email.updateValueAndValidity();
    expect(f.controls.email.hasError('um_dos_dois')).toBe(true);
    f.controls.usuario.setValue('livia.rocha');
    expect(f.valid).toBe(true);
    f.controls.usuario.setValue('com espaço');
    expect(f.valid).toBe(false);
    f.setValue({ email: 'livia@escola.com', usuario: '' });
    expect(f.valid).toBe(true);
    f.controls.email.setValue('sem-arroba');
    expect(f.valid).toBe(false);
  });
  it.each([
    ['Lívia da Rocha', 'livia.rocha'],
    ['João', 'joao'],
    ["Ana Clara D'Ávila", 'ana.davila'],
  ])('sugere %s como %s', (nome, usuario) => expect(sugerirUsuario(nome)).toBe(usuario));
});
