import { Component, computed, inject } from '@angular/core';
import { GameStore } from '../../../services/game.store';
import { ORE_INFO, oreLabel } from '../../../shared/ore-info';
import { ControlIcon, Icon } from '../../../shared/icon';
import { OreIcon } from '../../../shared/ore-icon';

@Component({
  selector: 'app-next-mine',
  imports: [ControlIcon, Icon, OreIcon],
  template: `
    @if (next(); as n) {
      <section class="sh-card next-mine" data-ui="next-mine">
        <div class="sh-row">
          <h2 class="sh-title mb-0">Mina {{ n.mineNumber }}</h2>
          <span class="sh-tag sh-tag-sale">À venda</span>
        </div>
        <div class="next-mine-lock"><app-icon name="lock" [size]="48" /></div>
        @for (c of n.cost; track c.oreType) {
          <div class="sh-row next-mine-cost" [attr.data-ui]="'next-mine-cost-' + c.oreType">
            <span><app-ore-icon [ore]="c.oreType" class="me-1" />{{ label(c.oreType) }}</span>
            <strong [class.sh-short]="store.quantityOf(c.oreType) < c.quantity">{{ store.quantityOf(c.oreType) }}/{{ c.quantity }}</strong>
          </div>
          <div class="sh-bar thin"><div class="sh-bar-fill energy" [style.width.%]="progress(c.oreType, c.quantity)"></div></div>
        }
        @if (!n.hasSlot) {
          <p class="sh-muted mt-2 mb-2">Sem espaço para uma nova mina. Use um ponto de habilidade em Minas.</p>
          <button type="button" class="sh-btn sh-btn-block" data-ui="next-mine-skills-btn" (click)="store.goToSkills()">
            <app-control-icon name="upgrade" /> Ir para habilidades
          </button>
        } @else {
          @if (missing(); as m) {
            <p class="sh-muted mt-2 mb-2">Faltam {{ m }}.</p>
          }
          <button type="button" class="sh-btn sh-btn-block next-mine-btn" data-ui="next-mine-unlock-btn" [disabled]="!canAfford() || store.busy()" (click)="store.unlockMine()">
            <app-icon name="lock" [size]="16" /> Desbloquear Mina {{ n.mineNumber }}
          </button>
        }
      </section>
    }
  `,
})
export class NextMine {
  protected store = inject(GameStore);
  protected next = this.store.nextMine;
  protected label = oreLabel;
  protected color = (o: keyof typeof ORE_INFO) => ORE_INFO[o]?.color;
  protected progress = (o: keyof typeof ORE_INFO, qty: number) => (qty > 0 ? Math.min(100, (this.store.quantityOf(o) / qty) * 100) : 100);

  // Usa o inventário local (atualiza a cada mineração); o servidor valida de novo ao comprar.
  protected canAfford = computed(() => {
    const n = this.next();
    return !!n && n.hasSlot && n.cost.every((c) => this.store.quantityOf(c.oreType) >= c.quantity);
  });

  /** Quanto falta de cada minério para pagar a mina (vazio se já dá). */
  protected missing = computed(() => {
    const n = this.next();
    if (!n) return '';
    return n.cost
      .map((c) => ({ c, diff: c.quantity - this.store.quantityOf(c.oreType) }))
      .filter((x) => x.diff > 0)
      .map((x) => `${x.diff} ${oreLabel(x.c.oreType)}`)
      .join(', ');
  });
}
