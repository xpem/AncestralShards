import { Component, ElementRef, afterNextRender, computed, inject, output, viewChild } from '@angular/core';
import { ItemStage, OreType } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { ControlIcon, Icon } from '../../../shared/icon';
import { OreIcon } from '../../../shared/ore-icon';
import { CRAFTED_STAGES, oreLabel, stageLabel } from '../../../shared/ore-info';

interface InventoryRow {
  ore: OreType;
  cells: { stage: ItemStage; quantity: number }[];
}

/** Gaveta lateral com tudo o que o jogador tem: uma linha por minério, com as quantidades por estágio. */
@Component({
  selector: 'app-inventory',
  imports: [ControlIcon, Icon, OreIcon],
  host: { '(document:keydown.escape)': 'closed.emit()' },
  template: `
    <div class="backdrop" data-ui="inventory-backdrop" (click)="closed.emit()"></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="inventory-title" data-ui="inventory">
      <div class="sh-row head">
        <h2 id="inventory-title" class="sh-title mb-0"><app-icon name="backpack" class="me-2" />Inventário</h2>
        <button #closeBtn type="button" class="sh-icon-btn" aria-label="Fechar inventário" title="Fechar" data-ui="inventory-close-btn" (click)="closed.emit()">
          <app-control-icon name="close" />
        </button>
      </div>
      @if (rows().length === 0) {
        <p class="sh-muted empty" data-ui="inventory-empty">Vazio. Minere para começar.</p>
      } @else {
        <ul class="list" data-ui="inventory-list">
          @for (row of rows(); track row.ore) {
            <li [attr.data-ui]="'inventory-item-' + row.ore">
              <span class="name"><app-ore-icon [ore]="row.ore" [size]="32" />{{ label(row.ore) }}</span>
              <span class="cells">
                @for (c of row.cells; track c.stage) {
                  <span class="cell" [attr.data-ui]="'inventory-item-' + row.ore + '-' + c.stage">
                    <small class="sh-muted">{{ stageName(c.stage) }}</small> <strong>{{ c.quantity }}</strong>
                  </span>
                }
              </span>
            </li>
          }
        </ul>
      }
    </aside>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(5, 3, 2, .7); touch-action: none; animation: fade .2s ease-out; }
    .drawer {
      position: fixed; top: 0; right: 0; bottom: 0; z-index: 41; width: min(85vw, 360px); display: flex; flex-direction: column;
      background: linear-gradient(180deg, var(--surface-2), var(--surface)); border-left: 1px solid var(--line-2);
      box-shadow: -8px 0 24px rgba(0, 0, 0, .5); animation: slide .2s ease-out;
    }
    .head { flex: none; padding: .75rem 1rem; border-bottom: 1px solid var(--line); }
    .empty { padding: 1rem; margin: 0; }
    .list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; list-style: none; margin: 0; padding: 0 1rem env(safe-area-inset-bottom); }
    .list li { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .7rem 0; border-top: 1px solid var(--line); }
    .list li:first-child { border-top: 0; }
    .name { display: flex; align-items: center; gap: .6rem; min-width: 0; padding-left: .2rem; }
    .cells { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .1rem .8rem; }
    .cell { white-space: nowrap; }
    .cell strong { margin-left: .3rem; }
    @keyframes fade { from { opacity: 0; } }
    @keyframes slide { from { transform: translateX(100%); } }
    @media (prefers-reduced-motion: reduce) { .backdrop, .drawer { animation: none; } }
  `,
})
export class Inventory {
  private store = inject(GameStore);
  readonly closed = output<void>();
  private closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');

  protected label = oreLabel;
  protected stageName = stageLabel;

  /** O bruto vem de `inventory`, que a mineração mantém em dia; os lapidados, do inventário completo. */
  protected rows = computed<InventoryRow[]>(() => {
    const by = new Map<OreType, InventoryRow['cells']>();
    const add = (ore: OreType, stage: ItemStage, quantity: number) => {
      if (quantity > 0) by.set(ore, [...(by.get(ore) ?? []), { stage, quantity }]);
    };
    for (const it of this.store.inventory()) add(it.oreType, 'Raw', it.quantity);
    for (const stage of CRAFTED_STAGES) {
      for (const it of this.store.fullInventory()) if (it.stage === stage) add(it.oreType, stage, it.quantity);
    }
    const order = this.store.ores().map((o) => o.oreType);
    const rank = (o: OreType) => (order.includes(o) ? order.indexOf(o) : order.length);
    return [...by].map(([ore, cells]) => ({ ore, cells })).sort((a, b) => rank(a.ore) - rank(b.ore));
  });

  constructor() {
    void this.store.loadFullInventory();
    afterNextRender(() => this.closeBtn().nativeElement.focus());
  }
}
