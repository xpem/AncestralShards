import { Component, OnInit, computed, inject } from '@angular/core';
import { CraftedStage, GemType, ItemStage, OreAmount, OreType, WorkshopGem, WorkshopRecipe } from '../../../models/shards.model';
import { GameStore, MAX_TIMES, stageLabel } from '../../../services/game.store';
import { ElementIcon } from '../../../shared/element-icon';
import { ElementLook, elementLook, oreColor, oreLabel } from '../../../shared/ore-info';
import { Potions } from './potions';

type Crafted = CraftedStage;
const STAGES: ItemStage[] = ['Raw', 'Polished', 'Faceted'];

/** Por que o botão está desabilitado (ou `null` se pode lapidar). */
interface Check {
  times: number;
  max: number;
  reason: string | null;
}

@Component({
  selector: 'app-workshop',
  imports: [ElementIcon, Potions],
  template: `
    <section class="sh-card sh-plate" id="oficina" data-ui="workshop">
      <h2 class="sh-title"><i class="bi bi-gem me-2"></i>Gemas</h2>
      @if (rows().length === 0) {
        <p class="sh-muted" data-ui="workshop-empty">Nenhuma gema ainda.</p>
      } @else {
        <ul class="sh-chips" data-ui="workshop-gems">
          @for (row of rows(); track row.ore) {
            <li class="sh-chip" [attr.data-ui]="'workshop-gem-' + row.ore">
              <span class="sh-dot" [style.background]="color(row.ore)"></span>
              {{ label(row.ore) }}
              @for (c of row.cells; track c.stage) {
                <small class="sh-muted">{{ stageName(c.stage) }}</small> <strong>{{ c.quantity }}</strong>
              }
            </li>
          }
        </ul>
      }

      <div class="sh-grid sh-pair mt-3" data-ui="workshop-recipes">
        @for (r of store.workshop(); track r.stage) {
          <article class="sh-recipe" [attr.data-ui]="'workshop-recipe-' + r.stage">
            <div class="sh-row">
              <h3 class="sh-recipe-title">{{ stageName(r.stage) }}</h3>
              @if (!r.skillAllows) {
                <button type="button" class="sh-tag sh-tag-btn sh-tag-lock" title="Ir às habilidades" [attr.data-ui]="'workshop-recipe-' + r.stage + '-lock-btn'" (click)="store.goToSkills()">
                  <i class="bi bi-lock"></i> Oficina nv. {{ r.level }}
                </button>
              }
            </div>
            <p class="sh-muted mb-2">
              {{ r.inputQuantity }}× {{ inputName(r) }} + {{ cost(r.cost, 1) }} → 1× {{ stageName(r.stage).toLowerCase() }}
            </p>
            @for (g of r.gems; track g.oreType) {
              @let c = check(r, g);
              <div class="sh-craft" [attr.data-ui]="'workshop-craft-' + r.stage + '-' + g.oreType">
                <div class="sh-row">
                  <span class="d-flex flex-wrap align-items-center column-gap-2">
                    <span class="sh-gem" [style.background]="color(g.oreType)"></span>
                    <strong>{{ label(g.oreType) }}</strong>
                    <span class="sh-muted">({{ g.available }})</span>
                    @if (stats(g.oreType, r.stage); as st) {
                      <small class="sh-muted text-nowrap" [attr.data-ui]="'workshop-craft-' + r.stage + '-' + g.oreType + '-stats'" [title]="'Chacra ' + st.look.label + ' · ataque ' + st.attack + ' · defesa ' + st.defense">
                        <app-element-icon [look]="st.look" /> Atq {{ st.attack }} · Def {{ st.defense }}
                      </small>
                    }
                  </span>
                  <span class="d-flex align-items-center gap-1">
                    <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="'workshop-craft-' + r.stage + '-' + g.oreType + '-btn'" [disabled]="c.reason !== null"
                            (click)="craft(r, g, 1)">Lapidar</button>
                    <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="'workshop-craft-' + r.stage + '-' + g.oreType + '-batch-btn'" [disabled]="batch(r, g).reason !== null"
                            [attr.aria-label]="'Lapidar ' + batchSize + ' vezes'" (click)="craft(r, g, batchSize)">×{{ batchSize }}</button>
                  </span>
                </div>
                @if (c.reason) {
                  <small class="sh-short d-block sh-craft-note">{{ c.reason }}</small>
                } @else {
                  <small class="sh-muted d-block sh-craft-note">Gasta {{ spend(r, g, 1) }}</small>
                  @if (batch(r, g).reason; as why) {
                    <small class="sh-muted d-block">×{{ batchSize }}: {{ why }}</small>
                  }
                }
              </div>
            }
          </article>
        }
      </div>
    </section>
    <app-potions />
  `,
})
export class Workshop implements OnInit {
  protected store = inject(GameStore);
  protected color = oreColor;
  protected label = oreLabel;
  protected stageName = stageLabel;
  /** Tamanho do lote do botão ×N (apresentação; o limite real de `times` é MAX_TIMES). */
  protected readonly batchSize = 5;

  protected rows = computed(() => {
    const by = new Map<OreType, { stage: ItemStage; quantity: number }[]>();
    for (const it of this.store.fullInventory()) {
      if (!STAGES.includes(it.stage)) continue;
      by.set(it.oreType, [...(by.get(it.oreType) ?? []), { stage: it.stage, quantity: it.quantity }]);
    }
    return [...by].map(([ore, cells]) => ({ ore, cells: cells.sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)) }));
  });

  /** Elemento, ataque e defesa da gema no estágio produzido (do catálogo do servidor). */
  protected stats(ore: OreType, stage: Crafted): { look: ElementLook; attack: number; defense: number } | null {
    const info = this.store.oreMap().get(ore);
    if (!info) return null;
    return {
      look: elementLook(info.element),
      attack: info.attack.find((a) => a.stage === stage)?.attack ?? 0,
      defense: info.defense.find((d) => d.stage === stage)?.defense ?? 0,
    };
  }

  ngOnInit(): void {
    void this.store.loadFullInventory();
  }

  protected inputName(r: WorkshopRecipe): string {
    const prev = STAGES[STAGES.indexOf(r.stage) - 1];
    return `gema ${stageLabel(prev).toLowerCase()}`;
  }

  protected cost(list: OreAmount[], times: number): string {
    return list.map((c) => `${c.quantity * times} ${oreLabel(c.oreType)}`).join(' + ');
  }

  protected spend(r: WorkshopRecipe, g: WorkshopGem, times: number): string {
    const gems = `${r.inputQuantity * times} ${oreLabel(g.oreType)} ${stageLabel(STAGES[STAGES.indexOf(r.stage) - 1]).toLowerCase()}`;
    return `${gems} + ${this.cost(r.cost, times)}`;
  }

  protected batch(r: WorkshopRecipe, g: WorkshopGem): Check {
    return this.check(r, g, this.batchSize);
  }

  /** Valida `times` lapidações e diz o motivo exato de não poder (o servidor continua sendo a palavra final). */
  protected check(r: WorkshopRecipe, g: WorkshopGem, times = 1): Check {
    let max = Math.min(MAX_TIMES, Math.floor(g.available / r.inputQuantity));
    for (const c of r.cost) max = Math.min(max, Math.floor(this.store.quantityOf(c.oreType) / c.quantity));
    max = Math.max(0, max);

    const fail = (reason: string): Check => ({ times, max, reason });
    if (!r.skillAllows) return fail(`Libere com a habilidade Oficina (nível ${r.level}).`);
    if (this.store.crafting()) return fail('Lapidando...');
    if (times > MAX_TIMES) return fail(`O limite é ${MAX_TIMES} por vez.`);

    const needGems = r.inputQuantity * times;
    if (g.available < needGems) {
      return fail(`Faltam gemas: precisa de ${needGems}, você tem ${g.available}.`);
    }
    for (const c of r.cost) {
      const need = c.quantity * times;
      const have = this.store.quantityOf(c.oreType);
      if (have < need) return fail(`Falta ${oreLabel(c.oreType)}: precisa de ${need}, você tem ${have}.`);
    }
    return { times, max, reason: null };
  }

  protected craft(r: WorkshopRecipe, g: WorkshopGem, times: number): void {
    if (this.check(r, g, times).reason) return;
    void this.store.craft(g.oreType as GemType, r.stage as Crafted, times);
  }
}
