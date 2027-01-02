import { AbstractControl, FormControl, ValidationErrors, Validators } from '@angular/forms';
import { validaUsuario } from '../../shared/formularios';

/** O e-mail e o nome de usuário são opcionais, mas a pessoa precisa de um deles para entrar. */
const umDosDois = (c: AbstractControl): ValidationErrors | null =>
  c.parent && !c.value?.trim() && !c.parent.get('usuario')?.value?.trim()
    ? { um_dos_dois: true }
    : null;

export function camposDeIdentificacao() {
  const email = new FormControl('', {
    nonNullable: true,
    validators: [umDosDois, Validators.email],
  });
  const usuario = new FormControl('', { nonNullable: true, validators: validaUsuario });
  usuario.valueChanges.subscribe(() => email.updateValueAndValidity());
  return { email, usuario };
}

/** Quem não tem e-mail recebe um nome pronto: "Lívia da Rocha" vira "livia.rocha". */
export function sugerirUsuario(nome: string): string {
  const partes = nome
    .normalize('NFD')
    .replace(/[^a-zA-Z\s]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/);
  const nomeDeUsuario = partes.length > 1 ? `${partes[0]}.${partes.at(-1)}` : partes[0];
  return nomeDeUsuario.slice(0, 30);
}
