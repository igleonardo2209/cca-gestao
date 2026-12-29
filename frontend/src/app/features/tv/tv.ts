import { Component, effect, inject, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe, hojeIso } from '../../shared/formatos';
import { conferir, confirmarSaida, inteiroEntre } from '../../shared/formularios';
import { JanelaAviso } from './janela-aviso';
import { JanelaCriterio } from './janela-criterio';
import { AvisoTv, ControleTv, CriterioChampions, PAINEIS, PainelTv, SEGUNDOS } from './modelos';
import { TvService } from './tv.service';

/** O que passa na TV da recepção: painéis, avisos e a competição. */
@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  templateUrl: './tv.html',
  styles: `
    ul {
      display: grid;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      padding: 12px 0;
      border-top: 1px solid var(--linha);
    }
    li > :first-child {
      flex: 1 1 240px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    li p {
      margin: 0;
      font-weight: 600;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .paineis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
      gap: 0 24px;
    }
    .paineis div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tempo {
      max-width: 320px;
    }
    .posicao {
      min-width: 2ch;
      font-weight: 700;
    }
    .turma {
      display: flex;
      gap: 10px;
    }
  `,
})
export class PaginaTv {
  private readonly servico = inject(TvService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  private readonly sessao = inject(SessaoService);
  protected readonly podeEditar = this.sessao.pode('tv:editar');
  protected readonly podeLancar = this.sessao.pode('champions:lancar');
  protected readonly podeAcesso = this.sessao.pode('usuarios:ver');
  protected readonly paineis = PAINEIS;
  protected readonly limites = SEGUNDOS;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({ loader: () => this.servico.controle() });
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly form = this.fb.group({
    aniversariantes: true,
    avisos: true,
    champions: true,
    eventos: true,
    segundos: [SEGUNDOS.padrao as number, inteiroEntre(SEGUNDOS.min, SEGUNDOS.max)],
  });

  constructor() {
    effect(() => {
      if (!this.pagina.hasValue() || this.form.dirty) return;
      this.form.reset(this.pagina.value().ajustes);
      if (!this.podeEditar) this.form.disable();
    });
  }

  /** Quando o aviso não está passando agora, diz por quê. */
  protected situacao(a: AvisoTv): 'agendado' | 'encerrado' | 'no_ar' {
    const hoje = hojeIso();
    return a.inicio > hoje ? 'agendado' : a.fim && a.fim < hoje ? 'encerrado' : 'no_ar';
  }
  protected ligado(p: PainelTv): boolean {
    return this.form.controls[p].value;
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.form)) return;
    const { segundos, ...paineis } = this.form.getRawValue();
    await this.executar('tv.salvo', async () => {
      const r = await this.servico.ajustar({ ...paineis, segundos: Number(segundos) });
      this.form.markAsPristine();
      return r;
    });
  }
  protected async editarAviso(a: AvisoTv | null): Promise<void> {
    const r = await this.abrir<ControleTv>(JanelaAviso, a);
    if (r) this.mostrar(r, 'tv.aviso_salvo');
  }
  protected async apagarAviso(a: AvisoTv): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'tv.apagar_titulo',
      texto: 'tv.apagar_texto',
      confirmar: 'tv.apagar',
    });
    if (ok) await this.executar('tv.aviso_apagado', () => this.servico.apagarAviso(a.id));
  }
  protected async editarCriterio(c: CriterioChampions | null): Promise<void> {
    const criterios = await this.abrir<CriterioChampions[]>(JanelaCriterio, c);
    if (criterios) this.mostrar({ ...this.pagina.value()!, criterios }, 'champions.criterio_salvo');
  }
  protected async apagarCriterio(c: CriterioChampions): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'champions.remover_titulo',
      texto: 'champions.remover_texto',
      confirmar: 'champions.remover',
      dados: { nome: c.nome },
    });
    if (ok)
      await this.executar('champions.criterio_removido', async () => ({
        ...this.pagina.value()!,
        criterios: await this.servico.apagarCriterio(c.id),
      }));
  }

  private abrir<R>(tela: typeof JanelaAviso | typeof JanelaCriterio, data: unknown) {
    const ref = this.janela.open<unknown, unknown, R>(tela, { data, width: '520px' });
    return firstValueFrom(ref.afterClosed());
  }
  private mostrar(r: ControleTv, aviso: string): void {
    this.pagina.set(r);
    this.avisos.sucesso(aviso);
  }
  private async executar(aviso: string, acao: () => Promise<ControleTv>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      this.mostrar(await acao(), aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
