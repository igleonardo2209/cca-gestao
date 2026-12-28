import { Directive, inject, resource, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { AvisosService } from '../../core/avisos.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { ConfiguracoesService } from './configuracoes.service';
import { Configuracao, Secao } from './modelos';

/** Carregar, salvar e avisar ao sair: igual em todas as seções. */
@Directive()
export abstract class SecaoConfiguracao {
  private readonly servico = inject(ConfiguracoesService);
  protected readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  protected readonly salvando = signal(false);
  protected readonly pagina = resource({ loader: () => this.servico.obter() });
  protected abstract readonly form: FormGroup;

  protected async gravar<S extends Secao>(secao: S, valor: () => Configuracao[S]): Promise<void> {
    if (this.salvando() || !conferir(this.form)) return;
    this.salvando.set(true);
    try {
      this.pagina.set(await this.servico.gravar(secao, valor()));
      this.form.markAsPristine();
      this.avisos.sucesso('configuracoes.salvo');
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
