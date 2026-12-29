import { Component, DestroyRef, ElementRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { GameStore } from '../../../services/game.store';
import { formatDuration } from '../../../shared/format';
import { Icon } from '../../../shared/icon';
import { oreColor, oreLabel } from '../../../shared/ore-info';
import { veinLabel, veinPercent } from '../../../shared/vein-info';
import { VeinList } from './vein-list';

/** Intervalo entre as consultas com a lista na tela: as minas são disputadas. */
const REFRESH_MS = 30_000;

/** Onde a energia é gasta: a mina de outro jogador que o usuário ocupa ou a lista para escolher uma. */
@Component({
  selector: 'app-veins-panel',
  imports: [Icon, VeinList],
  template: `
    <section class="sh-card" data-ui="veins-panel">
      @if (store.currentVein(); as v) {
        <div data-ui="vein-card" [style.--ore]="oreColor(v.oreType)">
          <div class="sh-row">
            <h2 class="sh-title name" data-ui="vein-card-title">{{ label(v) }}</h2>
            <span class="sh-tag ore">{{ oreLabel(v.oreType) }}</span>
          </div>
          <div class="sh-row mt-2">
            <span class="sh-muted">Veio</span>
            <strong class="mine-count" data-ui="vein-card-count">{{ store.veinLeft() }} / {{ v.capacity }}</strong>
          </div>
          <div class="sh-bar" role="progressbar" aria-label="Quanto resta do veio" [attr.aria-valuenow]="store.veinLeft()" aria-valuemin="0" [attr.aria-valuemax]="v.capacity">
            <div class="sh-bar-fill fill" [style.width.%]="percent({ remaining: store.veinLeft(), capacity: v.capacity })"></div>
          </div>
          <small class="sh-muted" data-ui="vein-card-expires">Sua vaga dura {{ expires() }} sem minerar.</small>
          @if (v.feePercent !== undefined) {
            <small class="sh-muted d-block" data-ui="vein-card-fee">
              {{ v.feePercent ? 'O dono fica com ' + v.feePercent + '% do minério. O extra do Drop duplo é todo seu.' : 'Esta mina não cobra taxa.' }}
            </small>
          }

          <button type="button" class="sh-btn sh-btn-block" data-ui="vein-mine-x10-btn" [disabled]="!canMine()"
                  aria-label="Minerar até 10 vezes" title="Minerar até 10 vezes" (click)="store.mineVein(10)">
            <app-icon name="pickaxe" [size]="16" /> ×10
          </button>
          <div class="links">
            <button type="button" class="sh-btn-ghost" data-ui="vein-choose-btn" [attr.aria-expanded]="choosing()" (click)="toggle()">
              {{ choosing() ? 'Fechar lista' : 'Trocar de mina' }}
            </button>
            <button type="button" class="sh-btn-ghost" data-ui="vein-leave-btn" [disabled]="store.busy()" (click)="store.leaveVein()">Sair</button>
          </div>
        </div>
      } @else {
        <h2 class="sh-title mb-0" data-ui="veins-title">Onde minerar</h2>
        <small class="sh-muted">Gaste sua energia no veio de outro jogador. O minério vai direto para o seu inventário.</small>
      }
      @if (showList()) {
        <app-vein-list (occupied)="onOccupied()" />
      }
    </section>
  `,
  styles: `
    /* O cabeçalho do jogo é fixo e cobriria o topo do cartão ao rolar até ele. */
    :host { display: block; scroll-margin-top: 6rem; }
    .name { min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: 1.1rem; }
    .ore { flex: none; color: var(--ore); }
    .fill { background: var(--ore); }
    .links { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .6rem; }
    .links button { justify-content: center; min-height: 40px; }
  `,
})
export class VeinsPanel implements OnInit {
  protected store = inject(GameStore);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected choosing = signal(false);
  protected showList = computed(() => !this.store.currentVein() || this.choosing());
  protected canMine = computed(() => this.store.availableEnergy() >= 1 && this.store.veinLeft() >= 1);
  protected expires = computed(() => formatDuration(Date.parse(this.store.currentVein()?.expiresAtUtc ?? '') - this.store.nowMs()));

  protected label = veinLabel;
  protected percent = veinPercent;
  protected oreLabel = oreLabel;
  protected oreColor = oreColor;

  constructor() {
    // Ao abrir a tela, pedir a troca ou perder a vaga: a lista que aparece precisa ser a de agora.
    effect(() => {
      if (this.showList()) untracked(() => void this.store.loadVeins());
    });
  }

  ngOnInit(): void {
    const refresh = () => {
      if (document.visibilityState === 'visible' && this.showList()) void this.store.loadVeins();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    });
  }

  /** A lista fecha e a página encolhe: traz de volta o cartão da mina recém-ocupada. */
  protected onOccupied(): void {
    this.choosing.set(false);
    setTimeout(() => this.host.nativeElement.scrollIntoView({ block: 'start' }));
  }

  protected toggle(): void {
    this.choosing.update((v) => !v);
  }
}
