import { Avatar } from '../../shared/avatar';
import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { Celula, Coluna, Tabela } from '../../shared/tabela';
import { JanelaTv } from './janela-tv';
import { SenhaProvisoria } from './janela-senha';
import { ComSenha, TOM_ACESSO, UsuarioResumo } from './modelos';
import { UsuariosService } from './usuarios.service';

/** Quem pode entrar no sistema. */
@Component({
  imports: [
    Avatar,
    CabecalhoPagina,
    Celula,
    DataLocalPipe,
    Estado,
    Etiqueta,
    MatButtonModule,
    RouterLink,
    Tabela,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina [titulo]="t('modulos.usuarios')" [descricao]="t('usuarios.descricao')">
        <a mat-stroked-button routerLink="permissoes">{{ t('permissoes.titulo') }}</a>
        <button mat-stroked-button type="button" (click)="novaTv()">
          {{ t('usuarios.nova_tv') }}
        </button>
        <a mat-flat-button routerLink="novo">{{ t('usuarios.novo') }}</a>
      </cca-cabecalho-pagina>
      @if (lista.isLoading()) {
        <cca-estado tipo="carregando" />
      } @else if (lista.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="lista.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-tabela
          [colunas]="colunas"
          [linhas]="lista.value() ?? []"
          [titulo]="t('modulos.usuarios')"
        >
          <ng-template ccaCelula="nome" let-x
            ><span class="pessoa"
              ><cca-avatar [nome]="x.nome" dono="equipe" [id]="x.id" [foto]="x.foto" /><strong>{{
                x.nome
              }}</strong></span
            ></ng-template
          >
          <ng-template ccaCelula="ultimo" let-x>{{
            x.ultimoAcesso ? (x.ultimoAcesso | dataLocal) : t('usuarios.nunca')
          }}</ng-template>
          <ng-template ccaCelula="situacao" let-x>
            <span class="situacao">
              <cca-etiqueta [tom]="tom(x)">{{ t('usuarios.' + x.situacao) }}</cca-etiqueta>
              @if (x.provisoria && x.situacao === 'ATIVO') {
                <cca-etiqueta tom="aviso">{{ t('usuarios.provisoria') }}</cca-etiqueta>
              }
            </span>
          </ng-template>
          <ng-template ccaCelula="acao" let-x>
            <a
              mat-stroked-button
              [routerLink]="[x.id]"
              [attr.aria-label]="t('usuarios.abrir') + ': ' + x.nome"
              >{{ t('usuarios.abrir') }}</a
            >
          </ng-template>
        </cca-tabela>
      }
    </ng-container>
  `,
})
export class Usuarios {
  private readonly servico = inject(UsuariosService);
  private readonly t = inject(TranslocoService);
  private readonly janela = inject(MatDialog);
  private readonly senha = inject(SenhaProvisoria);
  protected readonly lista = resource({ loader: () => this.servico.listar() });
  protected readonly tom = (x: UsuarioResumo) => TOM_ACESSO[x.situacao];
  protected readonly colunas: Coluna<UsuarioResumo>[] = [
    { id: 'nome', rotulo: 'pessoas.nome', valor: (x) => x.nome },
    {
      id: 'email',
      rotulo: 'login.identificacao',
      valor: (x) => [x.usuario, x.email].filter(Boolean).join(' · '),
      secundaria: true,
    },
    { id: 'cargo', rotulo: 'equipe.cargo', valor: (x) => this.t.translate(`cargos.${x.cargo}`) },
    { id: 'ultimo', rotulo: 'usuarios.ultimo_acesso', valor: (x) => x.ultimoAcesso ?? '' },
    {
      id: 'situacao',
      rotulo: 'alunos.situacao',
      valor: (x) => this.t.translate(`usuarios.${x.situacao}`),
    },
    { id: 'acao', rotulo: 'livros.acoes' },
  ];

  protected async novaTv(): Promise<void> {
    const r = await firstValueFrom(
      this.janela.open<JanelaTv, never, ComSenha>(JanelaTv, { width: '520px' }).afterClosed(),
    );
    if (!r) return;
    await this.senha.mostrar(r);
    this.lista.reload();
  }
}
