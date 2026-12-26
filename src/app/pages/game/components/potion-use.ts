import { Component, computed, inject, input, signal } from '@angular/core';
import { Potion } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { formatHm } from '../../../shared/format';
import { potionIcon, potionLabel } from '../../../shared/potion-info';

/** Botão de usar uma poção guardada. Pede confirmação quando parte dela se perderia por passar do teto. */
@Component({
  selector: 'app-potion-use',
  imports: [Icon],
  template: `
    @if (potion().quantity > 0) {
      <div class="mt-2" [attr.data-ui]="ui()">
        @if (confirming() && !blocked()) {
          <small class="sh-short d-block" [attr.data-ui]="ui() + '-waste'">{{ wasteText() }}</small>
          <span class="d-flex gap-2 mt-1">
            <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="ui() + '-confirm-btn'" (click)="use()">Usar mesmo assim</button>
            <button type="button" class="sh-btn sh-btn-sm sh-btn-ghost" [attr.data-ui]="ui() + '-cancel-btn'" (click)="confirming.set(false)">Cancelar</button>
          </span>
        } @else {
          <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="ui() + '-btn'" [disabled]="blocked() !== null || sending()" (click)="ask()">
            <app-icon [name]="icon()" [size]="16" /> Usar {{ label() }} ({{ potion().quantity }})
          </button>
          @if (blocked(); as why) {
            <small class="sh-muted d-block mt-1" [attr.data-ui]="ui() + '-note'">{{ why }}</small>
          }
          @if (usesLeft(); as left) {
            <small class="sh-muted d-block mt-1" [attr.data-ui]="ui() + '-uses-left'">{{ left === 1 ? 'Resta 1 uso' : 'Restam ' + left + ' usos' }} hoje.</small>
          }
        }
      </div>
    }
  `,
})
export class PotionUse {
  protected store = inject(GameStore);
  readonly potion = input.required<Potion>();
  /** Prefixo do `data-ui` (ex.: `energy-potion`). */
  readonly ui = input.required<string>();

  protected confirming = signal(false);
  protected sending = signal(false);
  protected label = computed(() => potionLabel(this.potion().type));
  protected icon = computed(() => potionIcon(this.potion().type));
  private waste = computed(() => this.store.potionWaste(this.potion()));

  /** Usos que restam hoje para esta poção: a que recupera as duas barras depende da que tem menos. */
  protected usesLeft = computed(() => {
    const state = this.store.potions();
    const p = this.potion();
    if (!state) return 0;
    return Math.min(p.energy > 0 ? state.energyUsesLeft : Infinity, p.exploreEnergy > 0 ? state.exploreUsesLeft : Infinity);
  });

  /** Por que não dá para usar agora (o servidor continua sendo a palavra final). */
  protected blocked = computed<string | null>(() => {
    const state = this.store.potions();
    const p = this.potion();
    if (!state) return null;
    if (this.usesLeft() < 1) {
      return `Limite de hoje atingido. Volta em ${formatHm(Date.parse(state.resetsAtUtc) - this.store.nowMs())}.`;
    }
    const w = this.waste();
    if (w.energy >= p.energy && w.explore >= p.exploreEnergy) return 'A energia já está cheia.';
    return null;
  });

  protected wasteText = computed(() => {
    const w = this.waste();
    const parts: string[] = [];
    if (w.energy > 0) parts.push(`${w.energy} de energia`);
    if (w.explore > 0) parts.push(`${w.explore} de exploração`);
    return parts.length ? `Não cabe inteira: você perderia ${parts.join(' e ')}.` : 'Agora cabe inteira na barra.';
  });

  protected ask(): void {
    const w = this.waste();
    if (w.energy > 0 || w.explore > 0) this.confirming.set(true);
    else void this.use();
  }

  protected async use(): Promise<void> {
    if (this.sending()) return;
    this.confirming.set(false);
    this.sending.set(true);
    try {
      await this.store.usePotion(this.potion().type);
    } finally {
      this.sending.set(false);
    }
  }
}
