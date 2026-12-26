import { Component, computed, inject } from '@angular/core';
import { GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { energyCaption } from '../../../shared/energy';
import { PotionUse } from './potion-use';

@Component({
  selector: 'app-energy-bar',
  imports: [Icon, PotionUse],
  template: `
    @if (player(); as p) {
      <section class="sh-card" data-ui="energy-bar">
        <div class="sh-row">
          <h2 class="sh-title mb-0"><app-icon name="bolt" class="me-1" />Energia</h2>
          <strong class="sh-count" data-ui="energy-count">{{ store.availableEnergy() }}/{{ p.maxEnergy }}</strong>
        </div>
        <div class="sh-bar" role="progressbar" [attr.aria-valuenow]="store.availableEnergy()" aria-valuemin="0" [attr.aria-valuemax]="p.maxEnergy">
          <div class="sh-bar-fill energy" [style.width.%]="percent()"></div>
        </div>
        <small class="sh-muted">{{ caption() }}</small>
        @if (potion(); as po) {
          <app-potion-use [potion]="po" ui="energy-potion" />
        }
      </section>
    }
  `,
})
export class EnergyBar {
  protected store = inject(GameStore);
  protected player = this.store.player;

  /** A poção que só mexe nesta barra (a das duas barras é usada na Oficina). */
  protected potion = computed(() => this.store.potions()?.items.find((p) => p.energy > 0 && p.exploreEnergy === 0));

  protected percent = computed(() => {
    const p = this.player();
    return p && p.maxEnergy > 0 ? (this.store.availableEnergy() / p.maxEnergy) * 100 : 0;
  });

  protected caption = computed(() => {
    const p = this.player();
    return p ? energyCaption(this.store.energyLive(), p.maxEnergy, p.secondsPerEnergy, this.store.nowMs()) : '';
  });
}
