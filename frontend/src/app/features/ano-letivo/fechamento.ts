import { Component, computed, inject, input, output, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { NotaPipe } from '../avaliacoes/nota';
import { AnoLetivoService } from './ano-letivo.service';
import { DadosDestino, JanelaDestino } from './janela-destino';
import { JanelaMotivo } from './janelas';
import { Destino, Fechamento, TOM_ETAPA, TOM_RESULTADO } from './modelos';

/** As três etapas do fim do ano de uma turma, com o resultado de cada aluno. */
@Component({
  selector: 'cca-fechamento',
  imports: [DataLocalPipe, Estado, Etiqueta, MatButtonModule, NotaPipe, TranslocoDirective],
  template: `
    <section class="cartao pilha" *transloco="let t" aria-labelledby="fechamento">
      @if (pagina.hasValue()) {
        @let f = pagina.value();
        <div class="topo">
          <div>
            <h2 id="fechamento">{{ t('fechamento.titulo') }}</h2>
            <p class="suave">{{ t('fechamento.descricao') }}</p>
          </div>
          <cca-etiqueta [tom]="f.semResultado ? 'neutro' : tonsEtapa[f.etapa]">{{
            t('fechamento.' + (f.semResultado ? 'sem_resultado' : f.etapa))
          }}</cca-etiqueta>
        </div>
        @if (!f.semResultado) {
          <ol class="passos">
            @for (p of passos(); track p.chave) {
              <li>
                <strong>{{ t('fechamento.' + p.chave) }}</strong>
                <span class="suave">{{
                  p.feito ? p.feito.por + ' · ' + (p.feito.em | dataLocal) : t('fechamento.falta')
                }}</span>
              </li>
            }
          </ol>
          @if (f.reaberta && f.etapa === 'ABERTA') {
            <p role="status">{{ t('fechamento.reaberta') }}</p>
          }
          @if (f.conferir.length) {
            <p class="erro">{{ t('fechamento.conferir', { nomes: f.conferir.join(', ') }) }}</p>
          }
          @if (f.alunos.length) {
            <h3>{{ t(f.confirmada ? 'fechamento.resultado' : 'fechamento.previsto') }}</h3>
            <ul class="itens">
              @for (a of f.alunos; track a.id) {
                <li>
                  <span>
                    <strong>{{ a.nome }}</strong>
                    @if (a.resultado) {
                      <span class="suave"
                        >{{ t('notas.media') }}: {{ a.media | nota }} ·
                        {{
                          t(destino(f, a.resultado), { livro: f.livro, proximo: f.proximo })
                        }}</span
                      >
                    } @else {
                      <span class="suave">{{
                        t('fechamento.faltam', { provas: a.faltam.join(', ') })
                      }}</span>
                    }
                  </span>
                  @if (a.resultado) {
                    <cca-etiqueta [tom]="tonsResultado[a.resultado]">{{
                      t('fechamento.' + a.resultado)
                    }}</cca-etiqueta>
                  } @else {
                    <cca-etiqueta>{{ t('notas.PARCIAL') }}</cca-etiqueta>
                  }
                </li>
              }
            </ul>
          }
          @if (f.acao && pendentes()) {
            <p class="suave">{{ t('fechamento.pendentes', { n: pendentes() }) }}</p>
          }
          @if ((f.acao && !pendentes() && f.alunos.length) || f.podeReabrir) {
            <div class="acoes">
              @if (f.acao && !pendentes() && f.alunos.length) {
                <button mat-flat-button type="button" [disabled]="ocupado()" (click)="avancar(f)">
                  {{ t('fechamento.acao_' + f.acao) }}
                </button>
              }
              @if (f.podeReabrir) {
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="reabrir(f)"
                >
                  {{ t('fechamento.reabrir') }}
                </button>
              }
            </div>
          }
        }
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </section>
  `,
  styles: `
    .passos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin: 0;
      padding-left: 20px;
    }
    .passos span {
      display: block;
    }
  `,
})
export class FechamentoDaTurma {
  private readonly servico = inject(AnoLetivoService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly janela = inject(MatDialog);
  readonly turmaId = input.required<string>();
  /** As notas podem ter sido travadas ou liberadas. */
  readonly mudou = output<void>();

  protected readonly tonsEtapa = TOM_ETAPA;
  protected readonly tonsResultado = TOM_RESULTADO;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => this.turmaId(),
    loader: ({ params }) => this.servico.fechamento(params),
  });
  private readonly dados = computed(() =>
    this.pagina.hasValue() ? this.pagina.value() : undefined,
  );
  protected readonly passos = computed(() => {
    const f = this.dados();
    return [
      { chave: 'passo_finalizada', feito: f?.finalizada },
      { chave: 'passo_revisada', feito: f?.revisada },
      { chave: 'passo_confirmada', feito: f?.confirmada },
    ];
  });
  protected readonly pendentes = computed(
    () => this.dados()?.alunos.filter((a) => !a.resultado).length ?? 0,
  );

  protected destino(f: Fechamento, resultado: string): string {
    if (resultado === 'REPROVADO') return 'fechamento.fica';
    return f.proximo ? 'fechamento.avanca' : 'fechamento.conclui';
  }

  /** Confirmar também muda a turma de livro, então o aviso diz o que vai acontecer com ela. */
  private textoDe(f: Fechamento, aprovados: number): string {
    if (f.acao !== 'CONFIRMAR') return `fechamento.texto_${f.acao}`;
    if (f.passado) return 'fechamento.texto_CONFIRMAR_passado';
    if (!aprovados) return 'fechamento.texto_CONFIRMAR_repete';
    return f.proximo ? 'fechamento.texto_CONFIRMAR' : 'fechamento.texto_CONFIRMAR_fim';
  }

  protected async avancar(f: Fechamento): Promise<void> {
    const n = (r: string) => f.alunos.filter((a) => a.resultado === r).length;
    const [aprovados, reprovados] = [n('APROVADO'), n('REPROVADO')];
    let destino: Destino | undefined;
    if (f.destinos) {
      const ref = this.janela.open<JanelaDestino, DadosDestino, Destino>(JanelaDestino, {
        data: { livro: f.livro, destinos: f.destinos, aprovados, reprovados },
        width: '520px',
        maxWidth: '95vw',
      });
      destino = await firstValueFrom(ref.afterClosed());
      if (!destino) return;
    } else {
      const ok = await this.confirmacao.perguntar({
        titulo: `fechamento.titulo_${f.acao}`,
        texto: this.textoDe(f, aprovados),
        confirmar: `fechamento.acao_${f.acao}`,
        dados: { aprovados, reprovados, proximo: f.proximo },
      });
      if (!ok) return;
    }
    this.ocupado.set(true);
    try {
      this.pagina.set(await this.servico.avancar(this.turmaId(), f.acao!, destino));
      this.avisos.sucesso(`fechamento.feito_${f.acao}`);
      this.mudou.emit();
    } catch (e) {
      this.avisos.erro(e);
      this.pagina.reload();
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async reabrir(f: Fechamento): Promise<void> {
    const ref = this.janela.open<JanelaMotivo, unknown, Fechamento>(JanelaMotivo, {
      data: { turmaId: this.turmaId(), confirmada: f.etapa === 'CONFIRMADA' },
      width: '520px',
      maxWidth: '95vw',
    });
    const novo = await firstValueFrom(ref.afterClosed());
    if (!novo) return;
    this.pagina.set(novo);
    this.avisos.sucesso('fechamento.reaberta_aviso');
    this.mudou.emit();
  }
}
