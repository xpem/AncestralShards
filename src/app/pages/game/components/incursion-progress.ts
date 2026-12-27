import { Component, computed, inject, input } from '@angular/core';
import { Incursion } from '../../../models/shards.model';
import { formatOres, GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { clearedRewards, isChamberCleared, loadStatus } from '../../../shared/incursion-info';
import { oreLabel, stageLabel } from '../../../shared/ore-info';
import { OreIcon } from '../../../shared/ore-icon';

/** Acompanhamento de uma rota enviada: o golem no caminho, o que já conquistou e a carga (o que resta e o que gastou). */
@Component({
  selector: 'app-incursion-progress',
  imports: [Icon, OreIcon],
  template: `
    @if (incursion().status === 'Running') {
      <div class="track" role="progressbar" aria-label="Andamento" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100" [attr.data-ui]="ui() + '-track'">
        <div class="line"><div class="line-fill" [style.width.%]="progress()"></div></div>
        @for (s of stops(); track s.number) {
          <span class="stop" [class.on]="s.cleared" [style.left.%]="s.at">{{ s.cleared ? '✓' : s.number }}</span>
        }
        <span class="walker" [style.left.%]="progress()"><app-icon name="golem" /></span>
      </div>
      <p class="mb-2" [attr.data-ui]="ui() + '-gained'">
        <span class="sh-muted">Conquistado até agora:</span>&ngsp;<strong>{{ gained().length ? ores(gained()) : 'nada ainda' }}</strong>
      </p>
    }

    @if (load(); as l) {
      <div class="load" [attr.data-ui]="ui() + '-load'">
        <h4 class="load-title"><app-icon name="backpack" [size]="16" /> Carga do golem</h4>
        <div class="item" [attr.data-ui]="ui() + '-load-quartz'">
          <app-ore-icon ore="Quartz" />
          <span class="name">Quartzo</span>
          <span><strong>{{ l.quartz - l.quartzSpent }}</strong>&ngsp;<span class="sh-muted">de {{ l.quartz }}</span></span>
          <div class="sh-bar thin"><div class="sh-bar-fill energy" [style.width.%]="percent(l.quartz - l.quartzSpent, l.quartz)"></div></div>
        </div>
        @for (g of l.gems; track g.oreType + g.stage) {
          <div class="item" [attr.data-ui]="ui() + '-load-' + g.oreType + '-' + g.stage">
            <app-ore-icon [ore]="g.oreType" />
            <span class="name">{{ label(g.oreType) }} {{ stage(g.stage).toLowerCase() }}</span>
            <span><strong>{{ g.quantity - g.spent }}</strong>&ngsp;<span class="sh-muted">de {{ g.quantity }}</span></span>
            <div class="sh-bar thin"><div class="sh-bar-fill stock" [style.width.%]="percent(g.quantity - g.spent, g.quantity)"></div></div>
          </div>
        }
        <p class="sh-muted mb-0 mt-2" [attr.data-ui]="ui() + '-spent'">
          {{ incursion().status === 'Running' ? 'Gasto até agora' : 'Gasto na rota' }}: {{ l.quartzSpent }} quartzos e {{ l.gemsSpent }} {{ l.gemsSpent === 1 ? 'gema' : 'gemas' }}.
        </p>
      </div>
    }
  `,
  styles: `
    /* As pontas recuam metade do golem, para ele caber no começo e no fim do caminho. */
    .track { position: relative; height: 58px; margin: .4rem 18px .5rem; }
    .line { position: absolute; left: 0; right: 0; bottom: 11px; height: 6px; border-radius: 999px; background: var(--line-2); overflow: hidden; }
    .line-fill { height: 100%; background: linear-gradient(90deg, #1fa39a, #7fe3c4); transition: width 1s linear; }
    .stop {
      position: absolute; bottom: 3px; display: grid; place-items: center; width: 22px; height: 22px; transform: translateX(-50%); border-radius: 50%;
      background: var(--inset); border: 2px solid var(--line-2); color: var(--muted); font-size: .7rem; font-weight: 700;
    }
    .stop.on { background: #1f4d3a; border-color: #7fe3c4; color: #8ff0bd; }
    .walker { position: absolute; bottom: 24px; line-height: 0; transform: translateX(-50%); transition: left 1s linear; }
    .walker app-icon { margin-block: 0; animation: golem-walk .8s steps(2, jump-none) infinite; }
    @keyframes golem-walk { from { transform: translateY(0) rotate(-3deg); } to { transform: translateY(-2px) rotate(3deg); } }
    @media (prefers-reduced-motion: reduce) { .walker app-icon { animation: none; } .walker, .line-fill { transition: none; } }
    p { font-size: .85rem; }
    .load { margin-bottom: .6rem; padding: .7rem .8rem; border-radius: .8rem; background: var(--inset); border: 1px solid var(--line); font-size: .85rem; }
    .load-title { margin: 0 0 .4rem; font-size: .85rem; font-weight: 700; }
    .item { display: grid; grid-template-columns: auto 1fr auto; align-items: center; column-gap: .5rem; }
    .item .sh-bar { grid-column: 1 / -1; height: 6px; margin: .2rem 0 .45rem; }
  `,
})
export class IncursionProgress {
  private store = inject(GameStore);
  readonly incursion = input.required<Incursion>();

  protected label = oreLabel;
  protected stage = stageLabel;
  protected ores = formatOres;
  protected ui = computed(() => 'incursion-card-' + this.incursion().route);
  protected gained = computed(() => clearedRewards(this.incursion(), this.store.nowMs()));
  protected load = computed(() => loadStatus(this.incursion(), this.store.nowMs()));

  /** Percentual do caminho; com uma casa, o golem anda um pouco a cada segundo mesmo nas rotas longas. */
  protected progress = computed(() => {
    const i = this.incursion();
    return Math.round(this.position(this.store.nowMs(), i) * 10) / 10;
  });
  /** As câmaras que o golem vence, no ponto do caminho em que cada uma termina. */
  protected stops = computed(() => {
    const i = this.incursion();
    const now = this.store.nowMs();
    return i.chambers.flatMap((c) => (c.endsAtUtc ? [{ number: c.number, cleared: isChamberCleared(c, now), at: this.position(Date.parse(c.endsAtUtc), i) }] : []));
  });

  private position(ms: number, i: Incursion): number {
    const start = Date.parse(i.sentAtUtc ?? '');
    const total = Date.parse(i.endsAtUtc ?? '') - start;
    return total > 0 ? Math.max(0, Math.min(100, ((ms - start) / total) * 100)) : 0;
  }

  protected percent = (value: number, total: number): number => (total > 0 ? (value / total) * 100 : 0);
}
