import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { AvisosService } from '../../core/avisos.service';
import { Cargo } from '../../core/modelos';
import { SessaoService } from '../../core/sessao.service';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { ConfirmacaoService } from '../../shared/confirmacao';
import { Estado } from '../../shared/estado';
import { Etiqueta } from '../../shared/etiqueta';
import { DataLocalPipe } from '../../shared/formatos';
import { conferir, confirmarSaida } from '../../shared/formularios';
import { LinhaDoTempo } from '../../shared/linha-do-tempo';
import { camposDeIdentificacao } from './identificacao';
import { SenhaProvisoria } from './janela-senha';
import { acessoTotal, CARGOS_DE_ACESSO, TOM_ACESSO, Usuario } from './modelos';
import { UsuariosService } from './usuarios.service';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    DataLocalPipe,
    Estado,
    Etiqueta,
    LinhaDoTempo,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @if (pagina.hasValue()) {
        @let x = pagina.value();
        <cca-cabecalho-pagina [titulo]="x.nome" [descricao]="t('cargos.' + x.cargo)">
          @if (x.tipo) {
            <a mat-stroked-button [routerLink]="['/' + x.tipo, x.id]">{{
              t('usuarios.ver_cadastro')
            }}</a>
          }
        </cca-cabecalho-pagina>

        <section class="cartao pilha">
          <h2>{{ t('usuarios.acesso') }}</h2>
          <dl class="dados">
            <div>
              <dt>{{ t('alunos.situacao') }}</dt>
              <dd class="situacao">
                <cca-etiqueta [tom]="tons[x.situacao]">{{
                  t('usuarios.' + x.situacao)
                }}</cca-etiqueta>
                @if (x.provisoria) {
                  <cca-etiqueta tom="aviso">{{ t('usuarios.provisoria') }}</cca-etiqueta>
                }
              </dd>
            </div>
            <div>
              <dt>{{ t('usuarios.ultimo_acesso') }}</dt>
              <dd>{{ x.ultimoAcesso ? (x.ultimoAcesso | dataLocal) : t('usuarios.nunca') }}</dd>
            </div>
            @if (x.tipo) {
              <div>
                <dt>{{ t('usuarios.dois_fatores') }}</dt>
                <dd>{{ t(x.doisFatores ? 'conta.dois_ligada' : 'conta.dois_desligada') }}</dd>
              </div>
            }
          </dl>
          @if (!x.tipo) {
            <p>{{ t('usuarios.tv_texto') }}</p>
          }
          @if (x.situacao === 'BLOQUEADO') {
            <p class="erro">{{ t('usuarios.bloqueado_texto') }}</p>
          }
          @if (x.proprio) {
            <p class="suave">{{ t('usuarios.proprio') }}</p>
            <div class="acoes">
              <a mat-stroked-button routerLink="/conta">{{ t('conta.titulo') }}</a>
            </div>
          } @else {
            <div class="acoes">
              @if (x.situacao === 'BLOQUEADO') {
                <button
                  mat-flat-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="desbloquear()"
                >
                  {{ t('usuarios.desbloquear') }}
                </button>
              }
              @if (x.situacao === 'DESATIVADO') {
                <button mat-flat-button type="button" [disabled]="ocupado()" (click)="ativar(true)">
                  {{ t('usuarios.reativar') }}
                </button>
              } @else {
                <button mat-stroked-button type="button" [disabled]="ocupado()" (click)="gerar(x)">
                  {{ t('usuarios.nova_senha') }}
                </button>
                @if (x.doisFatores) {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="ocupado()"
                    (click)="desligarDois(x)"
                  >
                    {{ t('usuarios.desligar_dois') }}
                  </button>
                }
                <button
                  mat-stroked-button
                  type="button"
                  [disabled]="ocupado()"
                  (click)="desativar(x)"
                >
                  {{ t('usuarios.desativar') }}
                </button>
              }
            </div>
          }
        </section>

        <form class="cartao pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <h2>{{ t(x.tipo ? 'usuarios.dados' : 'usuarios.tv_dados') }}</h2>
          <div class="grade">
            @if (x.tipo) {
              <cca-campo
                rotulo="login.email"
                ajuda="usuarios.email_ajuda"
                tipo="email"
                [controle]="form.controls.email"
              />
            }
            <cca-campo
              rotulo="usuarios.tv_usuario"
              [ajuda]="x.tipo ? 'usuarios.usuario_ajuda' : 'usuarios.tv_usuario_ajuda'"
              [maximo]="30"
              [controle]="form.controls.usuario"
            />
            <mat-form-field appearance="outline">
              <mat-label>{{ t('equipe.cargo') }}</mat-label>
              <select matNativeControl formControlName="cargo">
                @for (c of x.tipo ? cargos : [x.cargo]; track c) {
                  <option [ngValue]="c">{{ t('cargos.' + c) }}</option>
                }
              </select>
              @if (x.proprio) {
                <mat-hint>{{ t('usuarios.proprio_cargo') }}</mat-hint>
              }
            </mat-form-field>
          </div>
          @if (x.tipo && !x.proprio) {
            <p class="suave">{{ t('usuarios.cargo_ajuda') }}</p>
          }
          <div class="acoes">
            <button mat-flat-button [disabled]="ocupado()">{{ t('usuarios.salvar') }}</button>
          </div>
        </form>
        @if (x.movimentos.length) {
          <cca-linha-do-tempo [movimentos]="x.movimentos" />
        }
      } @else if (pagina.error()) {
        <cca-estado tipo="erro"
          ><button mat-stroked-button type="button" (click)="pagina.reload()">
            {{ t('acoes.tentar_de_novo') }}
          </button></cca-estado
        >
      } @else {
        <cca-estado tipo="carregando" />
      }
    </ng-container>
  `,
})
export class PaginaUsuario {
  private readonly servico = inject(UsuariosService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacao = inject(ConfirmacaoService);
  private readonly t = inject(TranslocoService);
  private readonly sessao = inject(SessaoService);
  private readonly senha = inject(SenhaProvisoria);
  readonly id = input.required<string>();
  protected readonly cargos = CARGOS_DE_ACESSO;
  protected readonly tons = TOM_ACESSO;
  protected readonly ocupado = signal(false);
  protected readonly pagina = resource({
    params: () => Number(this.id()),
    loader: ({ params }) => this.servico.obter(params),
  });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    ...camposDeIdentificacao(),
    cargo: ['PROFESSOR' as Cargo],
  });

  constructor() {
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const x = this.pagina.value();
      this.form.reset({ email: x.email, usuario: x.usuario, cargo: x.cargo });
      this.form.controls.cargo[x.proprio ? 'disable' : 'enable']();
    });
  }

  protected async salvar(): Promise<void> {
    if (!conferir(this.form)) return;
    const { email, usuario, cargo } = this.form.getRawValue();
    const x = this.pagina.value()!;
    if (acessoTotal(cargo) && !acessoTotal(x.cargo)) {
      const ok = await this.confirmacao.perguntar({
        titulo: 'usuarios.direcao_titulo',
        texto: 'usuarios.aviso_direcao',
        confirmar: 'usuarios.direcao_confirmar',
        dados: { nome: x.nome, cargo: this.t.translate(`cargos.${cargo}`) },
      });
      if (!ok) return;
    }
    await this.executar('usuarios.salvo', () =>
      this.servico.gravar(x.id, { email, usuario, cargo }),
    );
    if (x.proprio) await this.sessao.atualizar();
  }
  protected desbloquear(): Promise<void> {
    return this.executar('usuarios.desbloqueado', () =>
      this.servico.desbloquear(Number(this.id())),
    );
  }
  protected async desativar(x: Usuario): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'usuarios.desativar_titulo',
      texto: 'usuarios.desativar_texto',
      confirmar: 'usuarios.desativar',
      dados: { nome: x.nome },
    });
    if (ok) await this.ativar(false);
  }
  protected async desligarDois(x: Usuario): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'usuarios.desligar_dois_titulo',
      texto: 'usuarios.desligar_dois_texto',
      confirmar: 'usuarios.desligar_dois',
      dados: { nome: x.nome },
    });
    if (ok)
      await this.executar('usuarios.dois_desligado', () => this.servico.desligarDoisFatores(x.id));
  }
  protected ativar(ativo: boolean): Promise<void> {
    return this.executar(ativo ? 'usuarios.reativado' : 'usuarios.desativado', () =>
      this.servico.ativar(Number(this.id()), ativo),
    );
  }
  protected async gerar(x: Usuario): Promise<void> {
    const ok = await this.confirmacao.perguntar({
      titulo: 'usuarios.gerar_titulo',
      texto: x.tipo ? 'usuarios.gerar_texto' : 'usuarios.tv_gerar_texto',
      confirmar: 'usuarios.nova_senha',
      dados: { nome: x.nome },
    });
    if (!ok) return;
    await this.executar(null, async () => {
      const r = await this.servico.novaSenha(x.id);
      await this.senha.mostrar(r);
      return r.usuario;
    });
  }

  private async executar(aviso: string | null, acao: () => Promise<Usuario>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      this.pagina.set(await acao());
      if (aviso) this.avisos.sucesso(aviso);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  podeSair = () => confirmarSaida(this.form, this.confirmacao);
}
