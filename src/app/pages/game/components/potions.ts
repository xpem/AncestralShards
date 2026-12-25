import { Component, inject } from '@angular/core';
import { Potion } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { oreColor, oreLabel } from '../../../shared/ore-info';
import { potionEffect, potionLabel } from '../../../shared/potion-info';
import { PotionUse } from './potion-use';

/** Poções da Oficina: receitas, criação e uso. As receitas e os limites vêm do servidor. */
@Component({
  selector: 'app-potions',
  imports: [PotionUse],
  template: `
    @if (store.potions(); as state) {
      <section class="sh-card sh-plate mt-3" data-ui="potions">
        <h2 class="sh-title"><i class="bi bi-droplet-half me-2"></i>Poções</h2>
        <p class="sh-muted">Misture gemas brutas para recuperar energia. Cada barra aceita um número limitado de poções por dia.</p>
        <div class="sh-grid sh-pair" data-ui="potions-list">
          @for (p of state.items; track p.type) {
            @let why = reason(p);
            <article class="sh-recipe" [attr.data-ui]="'potion-' + p.type">
              <div class="sh-row">
                <h3 class="sh-recipe-title">{{ label(p.type) }}</h3>
                @if (!p.skillAllows) {
                  <button type="button" class="sh-tag sh-tag-btn sh-tag-lock" title="Ir às habilidades" [attr.data-ui]="'potion-' + p.type + '-lock-btn'" (click)="store.goToSkills()">
                    <i class="bi bi-lock"></i> Alquimia nv. {{ p.level }}
                  </button>
                } @else {
                  <span class="sh-tag" title="Guardadas" [attr.data-ui]="'potion-' + p.type + '-quantity'">{{ p.quantity }}</span>
                }
              </div>
              <p class="mb-2" [attr.data-ui]="'potion-' + p.type + '-effect'">{{ effect(p) }}</p>
              <ul class="sh-chips" [attr.data-ui]="'potion-' + p.type + '-cost'">
                @for (c of p.cost; track c.oreType) {
                  <li class="sh-chip" [class.sh-short]="store.quantityOf(c.oreType) < c.quantity">
                    <span class="sh-dot" [style.background]="color(c.oreType)"></span>
                    {{ oreName(c.oreType) }} <strong>{{ store.quantityOf(c.oreType) }}/{{ c.quantity }}</strong>
                  </li>
                }
              </ul>
              <button type="button" class="sh-btn sh-btn-block" [attr.data-ui]="'potion-' + p.type + '-brew-btn'" [disabled]="why !== null" (click)="store.brew(p.type, 1)">Criar</button>
              @if (why) {
                <small class="sh-short d-block sh-craft-note" [attr.data-ui]="'potion-' + p.type + '-reason'">{{ why }}</small>
              }
              <app-potion-use [potion]="p" [ui]="'potion-' + p.type + '-use'" />
            </article>
          }
        </div>
      </section>
    }
  `,
})
export class Potions {
  protected store = inject(GameStore);
  protected label = potionLabel;
  protected effect = potionEffect;
  protected color = oreColor;
  protected oreName = oreLabel;

  /** Por que não dá para criar agora (o servidor continua sendo a palavra final). */
  protected reason(p: Potion): string | null {
    if (!p.skillAllows) return `Libere com a habilidade Alquimia (nível ${p.level}).`;
    if (this.store.crafting()) return 'Preparando...';
    const missing = p.cost
      .map((c) => ({ ore: c.oreType, quantity: c.quantity - this.store.quantityOf(c.oreType) }))
      .filter((c) => c.quantity > 0);
    return missing.length ? `Faltam ${missing.map((m) => `${m.quantity} ${oreLabel(m.ore)}`).join(' e ')}.` : null;
  }
}
