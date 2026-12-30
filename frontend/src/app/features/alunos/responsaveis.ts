import { telefones } from '../../shared/buscar';
import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { mascarar } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { AlunosService } from './alunos.service';
import { ResponsavelComAlunos } from './modelos';

@Component({
  imports: [
    CabecalhoPagina,
    Celula,
    Estado,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('responsaveis.titulo')"
        [descricao]="t('responsaveis.descricao')"
      >
        <a mat-stroked-button routerLink="/alunos">{{ t('alunos.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="lista.value() ?? []"
          [titulo]="t('responsaveis.titulo')"
          [termos]="termos"
        >
          <ng-template ccaCelula="nome" let-r
            ><strong>{{ r.nome }}</strong></ng-template
          >
          <ng-template ccaCelula="acao" let-r>
            <a
              mat-stroked-button
              [routerLink]="[r.id]"
              [attr.aria-label]="t('livros.editar') + ': ' + r.nome"
              >{{ t('livros.editar') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
})
export class Responsaveis {
  private readonly servico = inject(AlunosService);
  protected readonly lista = resource({ loader: () => this.servico.responsaveis() });
  protected readonly termos = (r: ResponsavelComAlunos) =>
    telefones(r.telefone, mascarar('telefone', r.telefone));
  protected readonly colunas: Coluna<ResponsavelComAlunos>[] = [
    { id: 'nome', rotulo: 'pessoas.nome', valor: (r) => r.nome },
    {
      id: 'telefone',
      rotulo: 'pessoas.telefone',
      valor: (r) => mascarar('telefone', r.telefone) || '–',
    },
    { id: 'email', rotulo: 'pessoas.email', valor: (r) => r.email || '–', secundaria: true },
    {
      id: 'alunos',
      rotulo: 'modulos.alunos',
      valor: (r) => r.alunos.map((a) => a.nome).join(', ') || '–',
    },
    ...(inject(SessaoService).pode('alunos:editar')
      ? [{ id: 'acao', rotulo: 'livros.acoes' }]
      : []),
  ];
}
