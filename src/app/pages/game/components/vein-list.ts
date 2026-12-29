import { Component, computed, inject, output, signal } from '@angular/core';
import { AvailableVein, OreType } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { oreColor, oreLabel } from '../../../shared/ore-info';
import { feeText, veinKey, veinLabel, veinPercent } from '../../../shared/vein-info';

/** Quantas minas aparecem antes do "Ver todas": a lista fica acima das minas do jogador. */
const PREVIEW = 4;

/** As minas de outros jogadores que dá para ocupar e, sem nenhuma, a mina abandonada. */
@Component({
  selector: 'app-vein-list',
  imports: [Icon],
  template: `
    @if (store.veins(); as data) {
      @if (!store.currentVein() && data.abandonedMine; as abandoned) {
        <div class="abandoned" data-ui="abandoned-mine-card" [style.--ore]="oreColor(abandoned.oreType)">
          <strong>Mina abandonada</strong>
          <p class="sh-muted">Nenhuma mina livre agora. Enquanto isso, minere {{ oreLabel(abandoned.oreType) }} aqui. Ela fecha quando outra mina abrir.</p>
          <button type="button" class="sh-btn sh-btn-block" data-ui="abandoned-mine-x10-btn" [disabled]="store.availableEnergy() < 1"
                  aria-label="Minerar até 10 vezes na mina abandonada" (click)="store.mineAbandoned(10)">
            <app-icon name="pickaxe" [size]="16" /> ×10
          </button>
        </div>
      } @else {
        <div class="filters" role="group" aria-label="Filtrar por minério" data-ui="vein-filters">
          <button type="button" [class.active]="!store.veinFilter()" [attr.aria-pressed]="!store.veinFilter()" data-ui="vein-filter-all" (click)="filter(null)">Todas</button>
          @for (p of store.productions(); track p.focus) {
            <button type="button" [class.active]="store.veinFilter() === p.focus" [attr.aria-pressed]="store.veinFilter() === p.focus"
                    [attr.data-ui]="'vein-filter-' + p.focus" (click)="filter(p.focus)">{{ oreLabel(p.focus) }}</button>
          }
        </div>

        @if (store.maxVeinFee()) {
          <label class="sort" data-ui="vein-sort">
            <input type="checkbox" data-ui="vein-sort-fee-check" [checked]="store.veinSort() === 'fee'" (change)="store.sortVeins(store.veinSort() ? null : 'fee')" />
            Menor taxa primeiro
          </label>
        }

        <ul data-ui="vein-list">
          @for (v of shown(); track key(v)) {
            <li [attr.data-ui]="'vein-item-' + key(v)" [style.--ore]="oreColor(v.oreType)">
              <div class="info">
                <strong class="name">{{ label(v) }}</strong>
                <small class="sh-muted d-block"><b class="ore">{{ oreLabel(v.oreType) }}</b> · nível {{ v.owner.level }}{{ v.owner.isBot ? ' · bot' : '' }}</small>
                <div class="sh-bar thin"><div class="sh-bar-fill fill" [style.width.%]="percent(v)"></div></div>
                <small class="sh-muted">Veio {{ v.remaining }}/{{ v.capacity }}@if (fee(v.feePercent); as text) { · <span [class.fee]="v.feePercent" [attr.data-ui]="'vein-item-' + key(v) + '-fee'">{{ text }}</span>}</small>
              </div>
              <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="'vein-item-' + key(v) + '-occupy-btn'" [attr.aria-label]="'Minerar na ' + label(v)"
                      [disabled]="store.busy()" (click)="occupy(v)">Minerar</button>
            </li>
          } @empty {
            <li class="sh-muted" data-ui="vein-list-empty">
              {{ store.veinFilter() ? 'Nenhuma mina livre deste minério.' : 'Nenhuma mina livre agora.' }}
            </li>
          }
        </ul>
        @if (!all() && data.available.length > preview) {
          <button type="button" class="sh-btn-ghost more" data-ui="vein-more-btn" (click)="all.set(true)">Ver todas ({{ data.available.length }})</button>
        }
      }
    } @else if (store.veinsFailed()) {
      <p class="sh-muted" data-ui="vein-list-error">Não foi possível carregar as minas.</p>
      <button type="button" class="sh-btn-ghost" data-ui="vein-retry-btn" (click)="store.loadVeins()">Tentar de novo</button>
    } @else {
      <p class="sh-muted" data-ui="vein-list-loading">Procurando minas livres...</p>
    }
  `,
  styles: `
    :host { display: block; margin-top: .8rem; }
    p { margin: .3rem 0 0; }
    .filters { display: flex; gap: .4rem; overflow-x: auto; scrollbar-width: none; }
    .filters button {
      flex: none; min-height: 36px; padding: 0 .8rem; border-radius: 999px; font-size: .8rem;
      color: var(--muted); background: var(--inset); border: 1px solid var(--line);
    }
    .filters button.active { color: var(--gold-2); background: var(--accent-soft); border-color: var(--line-2); }
    .sort { display: flex; align-items: center; gap: .5rem; min-height: 36px; margin-top: .3rem; font-size: .8rem; color: var(--muted); cursor: pointer; }
    .sort input { width: 18px; height: 18px; accent-color: var(--accent); color-scheme: dark; }
    .fee { color: var(--gold-2); }
    ul { list-style: none; margin: .4rem 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: .9rem; padding: .7rem 0; border-bottom: 1px solid var(--line); }
    li:last-child { border-bottom: 0; padding-bottom: 0; }
    .info { flex: 1; min-width: 0; }
    .name { overflow-wrap: anywhere; }
    .ore { color: var(--ore); font-weight: 600; }
    .fill { background: var(--ore); }
    .more { width: 100%; justify-content: center; min-height: 40px; margin-top: .7rem; }
    .abandoned { padding: .8rem .9rem; border-radius: .8rem; background: var(--inset); border: 1px dashed var(--line-2); }
  `,
})
export class VeinList {
  protected store = inject(GameStore);
  readonly occupied = output<void>();

  protected readonly preview = PREVIEW;
  protected all = signal(false);
  protected shown = computed(() => {
    const list = this.store.veins()?.available ?? [];
    return this.all() ? list : list.slice(0, PREVIEW);
  });

  protected label = veinLabel;
  protected key = veinKey;
  protected fee = feeText;
  protected percent = veinPercent;
  protected oreLabel = oreLabel;
  protected oreColor = oreColor;

  protected filter(ore: OreType | null): void {
    void this.store.filterVeins(ore);
  }

  protected async occupy(v: AvailableVein): Promise<void> {
    if (await this.store.occupyVein(v)) this.occupied.emit();
  }
}
