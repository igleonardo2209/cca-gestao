import {
  Component,
  computed,
  ElementRef,
  inject,
  Injectable,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { mdiCheckCircleOutline } from '@mdi/js';
import { firstValueFrom } from 'rxjs';
import { AvisosService } from '../../core/avisos.service';
import { PreferenciasService } from '../../core/preferencias.service';
import { SessaoService } from '../../core/sessao.service';
import { Icone } from '../../shared/icone';
import { passosPara } from './passos';

@Component({
  imports: [
    Icone,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      @let p = passo();
      <mat-dialog-content>
        <div class="topo">
          <span class="suave" role="status">{{
            t('tutorial.passo', { n: n() + 1, total: passos.length })
          }}</span>
          @if (!ultimo()) {
            <button mat-button type="button" (click)="janela.close()">
              {{ t('tutorial.pular') }}
            </button>
          }
        </div>
        <div class="trilha" aria-hidden="true">
          <span [style.width.%]="((n() + 1) / passos.length) * 100"></span>
        </div>
        <div class="corpo">
          <span class="desenho"><cca-icone [desenho]="p.icone" /></span>
          <h2 #titulo tabindex="-1">{{ t('tutorial.' + p.id, { nome }) }}</h2>
          <ul>
            @for (f of p.frases; track f) {
              <li><cca-icone [desenho]="marca" />{{ t(f) }}</li>
            }
          </ul>
          @if (p.rota) {
            <button mat-stroked-button type="button" (click)="abrir(p.rota)">
              {{ t('tutorial.abrir') }}
            </button>
          }
        </div>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ t('tutorial.assunto') }}</mat-label>
          <select matNativeControl #s [value]="n()" (change)="ir(+s.value)">
            @for (x of passos; track x.id; let i = $index) {
              <option [value]="i" [selected]="i === n()">
                {{ i + 1 }}. {{ t('tutorial.' + x.id, { nome }) }}
              </option>
            }
          </select>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        @if (n()) {
          <button mat-stroked-button type="button" (click)="ir(n() - 1)">
            {{ t('tutorial.voltar') }}
          </button>
        }
        @if (ultimo()) {
          <button mat-flat-button type="button" (click)="janela.close()">
            {{ t('tutorial.concluir') }}
          </button>
        } @else {
          <button mat-flat-button type="button" (click)="ir(n() + 1)">
            {{ t('tutorial.proximo') }}
          </button>
        }
      </mat-dialog-actions>
    </ng-container>
  `,
  styles: `
    mat-dialog-content {
      max-height: calc(92dvh - 76px);
    }
    .topo {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 44px;
    }
    .trilha {
      height: 6px;
      margin: 4px 0 20px;
      border-radius: 3px;
      background: var(--realce);
      overflow: hidden;
    }
    .trilha span {
      display: block;
      height: 100%;
      background: var(--primaria);
      transition: width 0.2s ease;
    }
    .corpo {
      /* A janela não muda de tamanho a cada passo. */
      min-height: 320px;
      color: var(--texto);
    }
    .desenho {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 18px;
      background: var(--primaria);
      color: var(--sobre-primaria);
      zoom: 1.1;
    }
    h2 {
      margin: 16px 0 12px;
      outline: none;
    }
    ul {
      display: grid;
      gap: 12px;
      margin: 0 0 20px;
      padding: 0;
      list-style: none;
      font-size: 1rem;
      line-height: 1.5;
    }
    li {
      display: flex;
      gap: 10px;
    }
    li cca-icone {
      flex: none;
      color: var(--primaria);
    }
    mat-form-field {
      width: 100%;
      margin-top: 16px;
    }
    @media (prefers-reduced-motion: reduce) {
      .trilha span {
        transition: none;
      }
    }
  `,
})
class JanelaTutorial {
  protected readonly janela = inject(MatDialogRef);
  private readonly router = inject(Router);
  private readonly sessao = inject(SessaoService).atual()!;
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  protected readonly marca = mdiCheckCircleOutline;
  protected readonly nome = this.sessao.nome.split(' ')[0];
  protected readonly passos = passosPara(this.sessao.permissoes);
  protected readonly n = signal(0);
  protected readonly passo = computed(() => this.passos[this.n()]);
  protected readonly ultimo = computed(() => this.n() === this.passos.length - 1);

  constructor() {
    // O menu que abriu o tutorial devolve o foco a si mesmo ao fechar: retoma depois.
    this.janela.afterOpened().subscribe(() => this.focar());
    this.janela.keydownEvents().subscribe((e) => e.key === 'Escape' && this.janela.close());
  }

  protected ir(n: number): void {
    this.n.set(n);
    this.focar();
  }
  /** Leitor de tela e teclado acompanham a troca. */
  private focar(): void {
    setTimeout(() => this.titulo()?.nativeElement.focus());
  }
  protected abrir(rota: string): void {
    this.janela.close();
    void this.router.navigateByUrl(rota);
  }
}

@Injectable({ providedIn: 'root' })
export class TutorialService {
  private readonly janela = inject(MatDialog);
  private readonly sessao = inject(SessaoService);
  private readonly preferencias = inject(PreferenciasService).atual;
  private readonly avisos = inject(AvisosService);

  /** Na primeira entrada da pessoa. Fica gravado na conta: não repete em outro aparelho. */
  seForNovo(): void {
    const s = this.sessao.atual();
    if (s && !s.trocarSenha && !this.preferencias().tutorialVisto) void this.abrir();
  }
  async abrir(): Promise<void> {
    const ref = this.janela.open(JanelaTutorial, {
      width: '560px',
      maxWidth: '95vw',
      maxHeight: '92dvh',
      // Um toque fora não pode fechar sem querer; Esc e "Pular" fecham.
      disableClose: true,
      ariaLabel: 'Tutorial',
      autoFocus: 'h2',
    });
    await firstValueFrom(ref.afterClosed());
    if (this.sessao.atual() && !this.preferencias().tutorialVisto)
      await this.sessao.preferir({ tutorialVisto: true }).catch((e) => this.avisos.erro(e));
  }
}
