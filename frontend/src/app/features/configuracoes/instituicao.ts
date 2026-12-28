import { Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { ErroApi } from '../../core/erros';
import { CabecalhoPagina } from '../../shared/cabecalho-pagina';
import { Campo } from '../../shared/campo';
import { CamposEndereco } from '../../shared/campos-endereco';
import { Estado } from '../../shared/estado';
import { limparCnpj, mascarar, validaCnpj, validaTelefone } from '../../shared/formatos';
import { grupoEndereco, paraEnvio, paraFormulario, TEXTO } from '../../shared/formularios';
import { Mudancas } from '../../shared/mudancas';
import { reduzirImagem } from './imagem';
import { SecaoConfiguracao } from './secao';

@Component({
  imports: [
    CabecalhoPagina,
    Campo,
    CamposEndereco,
    Estado,
    MatButtonModule,
    Mudancas,
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <cca-cabecalho-pagina
        [titulo]="t('configuracoes.ir_instituicao')"
        [descricao]="t('configuracoes.instituicao_descricao')"
      >
        <a mat-stroked-button routerLink="/configuracoes">{{ t('configuracoes.voltar') }}</a>
      </cca-cabecalho-pagina>
      @if (pagina.hasValue()) {
        <form class="pilha" [formGroup]="form" (ngSubmit)="salvar()" novalidate>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.identificacao') }}</h2>
            <div class="grade">
              <cca-campo
                rotulo="configuracoes.nomeFantasia"
                [controle]="form.controls.nomeFantasia"
              />
              <cca-campo
                rotulo="configuracoes.razaoSocial"
                [controle]="form.controls.razaoSocial"
              />
              <cca-campo
                rotulo="configuracoes.cnpj"
                mascara="cnpj"
                [maximo]="18"
                [controle]="form.controls.cnpj"
              />
              <cca-campo
                rotulo="pessoas.telefone"
                mascara="telefone"
                [maximo]="15"
                [controle]="form.controls.telefone"
              />
              <cca-campo rotulo="login.email" tipo="email" [controle]="form.controls.email" />
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.responsavel') }}</h2>
            <div class="grade">
              <cca-campo rotulo="pessoas.nome" [controle]="form.controls.responsavel" />
              <cca-campo
                rotulo="configuracoes.cargoResponsavel"
                ajuda="configuracoes.cargo_ajuda"
                [controle]="form.controls.cargoResponsavel"
              />
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.endereco') }}</h2>
            <cca-campos-endereco [grupo]="form.controls.endereco" />
          </section>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.logo') }}</h2>
            <p class="suave">{{ t('configuracoes.logo_ajuda') }}</p>
            <div class="logo" [class.sistema]="!logo()">
              <img [src]="logo() || 'marca/logo.webp'" [alt]="t('configuracoes.logo')" />
            </div>
            <div class="acoes">
              <input
                #arquivo
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp"
                [attr.aria-label]="t('configuracoes.logo_escolher')"
                (change)="escolher(arquivo)"
              />
              <button mat-stroked-button type="button" (click)="arquivo.click()">
                {{ t('configuracoes.logo_escolher') }}
              </button>
              @if (logo()) {
                <button mat-stroked-button type="button" (click)="trocarLogo(null)">
                  {{ t('configuracoes.logo_padrao') }}
                </button>
              }
            </div>
          </section>
          <section class="cartao pilha">
            <h2>{{ t('configuracoes.informacoes') }}</h2>
            <cca-campo
              rotulo="configuracoes.informacoes"
              ajuda="configuracoes.informacoes_ajuda"
              [linhas]="4"
              [maximo]="1000"
              [controle]="form.controls.informacoes"
            />
          </section>
          <div class="acoes">
            <button mat-flat-button [disabled]="salvando()">
              {{ t('configuracoes.salvar') }}
            </button>
          </div>
        </form>
        <cca-mudancas [registros]="pagina.value().historico.instituicao" />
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
  styles: `
    .logo {
      justify-self: start;
      align-self: start;
      width: fit-content;
      max-width: 100%;
      box-sizing: border-box;
      padding: 12px 20px;
      border: 1px solid var(--linha);
      border-radius: 12px;
      background: #fff;
    }
    .sistema {
      background: var(--menu);
    }
    img {
      display: block;
      width: auto;
      height: auto;
      max-width: 200px;
      max-height: 120px;
    }
  `,
})
export class PaginaInstituicao extends SecaoConfiguracao {
  private readonly fb = inject(FormBuilder);
  protected readonly form = this.fb.nonNullable.group({
    nomeFantasia: ['', TEXTO],
    razaoSocial: [''],
    cnpj: ['', validaCnpj],
    telefone: ['', validaTelefone],
    email: ['', Validators.email],
    responsavel: [''],
    cargoResponsavel: [''],
    informacoes: [''],
    endereco: grupoEndereco(this.fb),
    logo: this.fb.control<string | null>(null),
  });

  /** O sinal faz a prévia mudar assim que a imagem termina de ser lida. */
  protected readonly logo = toSignal(this.form.controls.logo.valueChanges);

  constructor() {
    super();
    effect(() => {
      if (!this.pagina.hasValue()) return;
      const i = this.pagina.value().instituicao;
      this.form.reset({ ...paraFormulario(i), cnpj: mascarar('cnpj', i.cnpj) });
    });
  }

  protected trocarLogo(logo: string | null): void {
    this.form.controls.logo.setValue(logo);
    this.form.markAsDirty();
  }
  protected async escolher(campo: HTMLInputElement): Promise<void> {
    const arquivo = campo.files?.[0];
    // Sem limpar, escolher o mesmo arquivo de novo não avisaria.
    campo.value = '';
    if (!arquivo) return;
    try {
      this.trocarLogo(await reduzirImagem(arquivo));
    } catch {
      this.avisos.erro(new ErroApi({ status: 400, codigo: 'logo_invalida' }));
    }
  }
  protected salvar(): Promise<void> {
    return this.gravar('instituicao', () => {
      const v = this.form.getRawValue();
      return { ...paraEnvio(v), cnpj: limparCnpj(v.cnpj) };
    });
  }
}
