import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ConfirmacaoService } from './confirmacao';
import {
  mascarar,
  soDigitos,
  validaCep,
  validaCpf,
  validaPassado,
  validaTelefone,
} from './formatos';
import { Endereco, ENDERECO_VAZIO } from './modelos-pessoa';

/** Obrigatório, inteiro e dentro do limite. */
export const inteiroEntre =
  (min: number, max: number) =>
  ({ value }: AbstractControl): ValidationErrors | null => {
    const texto = String(value ?? '').trim();
    if (!texto) return { required: true };
    return /^\d+$/.test(texto) && Number(texto) >= min && Number(texto) <= max
      ? null
      : { faixa: true };
  };
/** Nome de usuário do painel, que entra sem e-mail. Sem "@", nunca se confunde com um. */
export const usuarioValido = (v: string) => /^[a-z0-9][a-z0-9._-]{3,29}$/i.test(v.trim());
export const validaUsuario = ({ value }: AbstractControl<string>): ValidationErrors | null =>
  !value || usuarioValido(value) ? null : { usuario: true };
export const TEXTO = [Validators.required, Validators.pattern(/\S/)];

/** Marca os erros e leva o foco ao primeiro campo com problema. */
export function conferir(form: FormGroup, raiz: ParentNode = document): boolean {
  form.markAllAsTouched();
  if (form.valid) return true;
  raiz.querySelector<HTMLElement>('form :is(input, select, textarea).ng-invalid')?.focus();
  return false;
}

export const confirmarSaida = (
  form: FormGroup,
  confirmacao: ConfirmacaoService,
  outraMudanca = false,
) =>
  (!form.dirty && !outraMudanca) ||
  confirmacao.perguntar({
    titulo: 'sair.titulo',
    texto: 'sair.texto',
    confirmar: 'sair.confirmar',
  });

export const grupoEndereco = (fb: FormBuilder) =>
  fb.nonNullable.group({ ...ENDERECO_VAZIO, cep: ['', validaCep] as [string, typeof validaCep] });

/** Campos comuns a aluno, professor e funcionário. */
export const camposPessoa = (fb: FormBuilder) => ({
  nome: fb.nonNullable.control('', TEXTO),
  cpf: fb.nonNullable.control('', validaCpf),
  nascimento: fb.nonNullable.control('', validaPassado),
  telefone: fb.nonNullable.control('', validaTelefone),
  email: fb.nonNullable.control('', Validators.email),
  endereco: grupoEndereco(fb),
});

interface ComMascara {
  cpf?: string;
  telefone: string;
  endereco?: Endereco;
}
/** Do formato gravado (só dígitos) para o que a pessoa vê no formulário. */
export function paraFormulario<T extends ComMascara>(p: T): T {
  const r = { ...p, telefone: mascarar('telefone', p.telefone) };
  if (p.cpf !== undefined) r.cpf = mascarar('cpf', p.cpf);
  if (p.endereco) r.endereco = { ...p.endereco, cep: mascarar('cep', p.endereco.cep) };
  return r;
}
export function paraEnvio<T extends ComMascara>(p: T): T {
  const r = { ...p, telefone: soDigitos(p.telefone) };
  if (p.cpf !== undefined) r.cpf = soDigitos(p.cpf);
  if (p.endereco) r.endereco = { ...p.endereco, cep: soDigitos(p.endereco.cep) };
  return r;
}
