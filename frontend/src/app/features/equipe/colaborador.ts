import { FotoPerfil } from '../../shared/foto-perfil';
import { Component, computed, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, MascaraPipe } from '../../shared/formatos';
import { HorariosPipe } from '../../shared/horarios';
import { LinhaDoTempo } from '../../shared/linha-do-tempo';
import { DIAS, enderecoTexto } from '../../shared/modelos-pessoa';
import { BotaoTurma } from '../turmas/botao-turma';
import { EquipeService } from './equipe.service';
import { JanelaAusencia } from './janela-ausencia';
import { Ausencia, Colaborador, TipoEquipe } from './modelos';

@Component({
  imports: [
    BotaoTurma,
    FotoPerfil,
    CabecalhoPagina,
    DataLocalPipe,
    Estado,
    Etiqueta,
    HorariosPipe,
    LinhaDoTempo,
    MascaraPipe,
    MatButtonModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './colaborador.html',
})
export class FichaColaborador {
  private readonly servico = inject(EquipeService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  protected readonly sessao = inject(SessaoService);
  readonly tipo = input.required<TipoEquipe>();
  readonly id = input.required<string>();
  protected readonly enderecoTexto = enderecoTexto;

  protected readonly pagina = resource({
    params: () => ({ tipo: this.tipo(), id: Number(this.id()) }),
    loader: ({ params }) => this.servico.obter(params.tipo, params.id),
  });
  protected readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly semana = computed(() =>
    DIAS.map((dia) => ({
      dia,
      horas: (this.dados()?.disponibilidade ?? [])
        .filter((d) => d.dia === dia)
        .map((d) => `${d.inicio}–${d.fim}`)
        .sort()
        .join(', '),
    })).filter((d) => d.horas),
  );
  protected readonly ausencias = computed(() =>
    [...(this.dados()?.ausencias ?? [])].sort((a, b) => b.inicio.localeCompare(a.inicio)),
  );

  protected async registrar(): Promise<void> {
    const ref = this.janela.open<JanelaAusencia, Colaborador, Colaborador>(JanelaAusencia, {
      data: this.dados(),
      width: '520px',
      maxWidth: '95vw',
    });
    const c = await firstValueFrom(ref.afterClosed());
    if (c) this.trocar(c, 'ausencias.salva');
  }

  protected async remover(a: Ausencia): Promise<void> {
    const confirmou = await this.confirmacao.perguntar({
      titulo: 'ausencias.remover_titulo',
      texto: 'ausencias.remover_texto',
      confirmar: 'ausencias.remover',
    });
    if (!confirmou) return;
    try {
      this.trocar(
        await this.servico.removerAusencia(Number(this.id()), a.id),
        'ausencias.removida',
      );
    } catch (e) {
      this.avisos.erro(e);
    }
  }

  /** Relê a ficha: a linha do tempo também ganhou um registro. */
  protected async trocarFoto(): Promise<void> {
    const c = await this.servico.obter(this.tipo(), Number(this.id())).catch(() => null);
    if (c) this.pagina.set(c);
  }
  private trocar(c: Colaborador, aviso: string): void {
    this.pagina.set(c);
    this.avisos.sucesso(aviso);
  }
}
