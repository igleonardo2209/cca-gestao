import { Component, inject, input, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { MatriculasService } from './matriculas.service';
import { TOM_CONTRATO } from './modelos';

/** Na ficha do aluno: os contratos dele e o caminho para fazer um novo. */
@Component({
  selector: 'cca-contratos-aluno',
  imports: [DataLocalPipe, Etiqueta, MatButtonModule, RouterLink, TranslocoDirective],
  template: `
    <section class="cartao pilha" aria-labelledby="titulo-contratos" *transloco="let t">
      <div class="topo">
        <h2 id="titulo-contratos">{{ t('matriculas.titulo_ficha') }}</h2>
        @if (podeEditar && podeNovo()) {
          <a
            mat-stroked-button
            routerLink="/matriculas/novo"
            [queryParams]="{ aluno: alunoId() }"
            >{{ t('matriculas.fazer') }}</a
          >
        }
      </div>
      @if (lista.hasValue()) {
        <ul class="itens">
          @for (c of lista.value(); track c.id) {
            <li>
              <span>
                <strong>{{ t('matriculas.' + c.tipo) }} {{ c.ano }}</strong>
                <span class="suave"
                  >{{ c.idioma }}: {{ c.livro }} · Nº {{ c.numero }} ·
                  {{ c.data | dataLocal }}</span
                >
              </span>
              <span class="acoes">
                <cca-etiqueta [tom]="tom[c.situacao]">{{
                  t('matriculas.' + c.situacao)
                }}</cca-etiqueta>
                <a
                  mat-stroked-button
                  [routerLink]="['/matriculas', c.id]"
                  [attr.aria-label]="t('matriculas.abrir') + ': ' + c.numero"
                  >{{ t('matriculas.abrir') }}</a
                >
              </span>
            </li>
          } @empty {
            <li class="suave">{{ t('matriculas.nenhum') }}</li>
          }
        </ul>
      } @else if (lista.error()) {
        <button mat-stroked-button type="button" (click)="lista.reload()">
          {{ t('acoes.tentar_de_novo') }}
        </button>
      }
    </section>
  `,
})
export class ContratosAluno {
  private readonly servico = inject(MatriculasService);
  readonly alunoId = input.required<number>();
  readonly podeNovo = input(true);
  protected readonly podeEditar = inject(SessaoService).pode('matriculas:editar');
  protected readonly tom = TOM_CONTRATO;
  protected readonly lista = resource({
    params: () => this.alunoId(),
    loader: ({ params }) => this.servico.doAluno(params),
  });
}
