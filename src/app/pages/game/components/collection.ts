import { Component, computed, inject, signal } from '@angular/core';
import { CollectionEntry, OreType } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { bestStage } from '../../../shared/collection';
import { OreCard } from './ore-card';
import { OreModal } from './ore-modal';

/** Álbum de minérios: uma carta por minério que não é moeda. O total vem do servidor. */
@Component({
  selector: 'app-collection',
  imports: [Icon, OreCard, OreModal],
  template: `
    <section class="sh-card sh-plate" data-ui="collection">
      <div class="sh-row">
        <h2 class="sh-title mb-0"><app-icon name="cards" class="me-2" />Coleção</h2>
        <span class="sh-count" title="Acabamentos obtidos" data-ui="collection-progress">{{ obtained() }}/{{ total() }}</span>
      </div>
      <div class="sh-bar thin" role="progressbar" aria-label="Coleção" [attr.aria-valuenow]="obtained()" aria-valuemin="0" [attr.aria-valuemax]="total()">
        <div class="sh-bar-fill mission" [style.width.%]="total() ? (obtained() / total()) * 100 : 0"></div>
      </div>
      <p class="sh-muted">Obtenha o minério para liberar a carta e lapide-o para melhorar a borda. Cada acabamento dá uma recompensa.</p>
      <div class="album" data-ui="collection-grid">
        @for (c of cards(); track c.oreType) {
          <app-ore-card [entry]="c" (opened)="show(c)" />
        }
      </div>
    </section>
    @if (openedCard(); as c) {
      <app-ore-modal [entry]="c" (closed)="opened.set(null)" />
    }
  `,
  styles: `
    .album { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); }
    @media (min-width: 768px) { .album { align-items: start; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); } }
  `,
})
export class Collection {
  private store = inject(GameStore);
  protected cards = computed(() => this.store.collection() ?? []);
  private stages = computed(() => this.cards().flatMap((c) => c.stages));
  protected total = computed(() => this.stages().length);
  protected obtained = computed(() => this.stages().filter((s) => s.obtained).length);
  protected opened = signal<OreType | null>(null);
  /** Lida da lista, para o modal refletir o resgate na hora. */
  protected openedCard = computed(() => this.cards().find((c) => c.oreType === this.opened()));

  protected show(card: CollectionEntry): void {
    if (!bestStage(card)) return;
    this.opened.set(card.oreType);
    void this.store.markCardSeen(card.oreType);
  }
}
