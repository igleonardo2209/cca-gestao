import { Component, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { IDIOMAS, Preferencias, TAMANHOS_TEXTO, Tema } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { FotoPerfil } from '../../shared/foto-perfil';
import { FormSenha } from './form-senha';
import { SegurancaConta } from './seguranca-conta';

@Component({
  imports: [CabecalhoPagina, FormSenha, FotoPerfil, SegurancaConta, TranslocoDirective],
  templateUrl: './conta.html',
  styleUrl: './conta.scss',
})
export class Conta {
  private readonly avisos = inject(AvisosService);
  protected readonly sessao = inject(SessaoService);
  protected readonly preferencias = inject(PreferenciasService).atual;
  protected readonly idiomas = IDIOMAS;
  protected readonly tamanhos = TAMANHOS_TEXTO;
  protected readonly temas: Tema[] = ['claro', 'escuro'];

  protected async preferir(p: Partial<Preferencias>): Promise<void> {
    await this.sessao.preferir(p).catch((e) => this.avisos.erro(e));
  }
}
