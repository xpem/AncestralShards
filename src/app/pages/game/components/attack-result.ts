import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { AttackResult, GemStack } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { splitDamage } from '../../../shared/attack-math';
import { formatPoints } from '../../../shared/deposit-info';
import { ElementIcon } from '../../../shared/element-icon';
import { elementLook, formatMultiplier, oreLabel, stageLabel } from '../../../shared/ore-info';
import { ControlIcon, Icon } from '../../../shared/icon';
import { OreIcon } from '../../../shared/ore-icon';

/** Ritmo da animação (ms). Os golpes dividem um tempo máximo, para muitas pilhas não alongarem a cena. */
const HIT_MS = 900;
const ALL_HITS_MS = 3200;
const COUNTER_MS = 1300;
const PAUSE_MS = 350;
const TICK_MS = 40;

/** Resultado de um ataque: os golpes baixam a defesa, o depósito contra-ataca e o resumo mostra os números do servidor. */
@Component({
  selector: 'app-attack-result',
  imports: [ControlIcon, ElementIcon, Icon, OreIcon],
  host: { '(document:keydown.escape)': 'next()' },
  template: `
    <div class="backdrop" (click)="next()">
      <section class="sh-card sh-plate box" [class.shake]="shaking()" role="dialog" aria-modal="true" aria-labelledby="attack-result-title" data-ui="attack-result">
        <h2 id="attack-result-title" class="sh-title text-center" data-ui="attack-result-title" aria-live="polite">{{ title() }}</h2>

        <div class="target">
          <app-element-icon class="target-icon" [look]="look()" [size]="64" [class.broken]="done() && result().broken" />
          @for (h of lastHit(); track h.index) {
            <strong class="float" data-ui="attack-result-hit">−{{ points(h.damage) }}</strong>
          }
        </div>

        <div class="sh-row">
          <span class="sh-muted">Defesa</span>
          <strong data-ui="attack-result-defense">{{ defense() }} / {{ result().deposit.defenseMax }}</strong>
        </div>
        <div class="sh-bar"><div class="sh-bar-fill defense live" [style.width.%]="percent(defense(), result().deposit.defenseMax)"></div></div>

        <ul class="hits" data-ui="attack-result-hits">
          @for (h of hits(); track h.index) {
            <li [class.shown]="h.index < landed()">
              <span><app-ore-icon [ore]="h.stack.oreType" class="me-2" />{{ name(h.stack) }}
                @if (h.multiplier !== 1) { <small [class]="h.multiplier > 1 ? 'sh-adv' : 'sh-short'">{{ mult(h.multiplier) }}</small> }
              </span>
              <strong>−{{ points(h.damage) }}</strong>
            </li>
          }
        </ul>

        <div class="counter" [class.shown]="counterOn()" data-ui="attack-result-counter">
          <div class="sh-row"><span><app-control-icon name="reply" class="me-1" />Contra-ataque</span><strong class="sh-short">{{ points(result().counterAttack) }}</strong></div>
          <div class="sh-row"><span class="sh-muted"><app-icon name="shield" [size]="16" class="me-1" />Absorvido{{ defenders() }}</span><strong class="sh-adv">{{ points(result().absorbed) }}</strong></div>
          <div class="sh-row">
            <span class="sh-muted"><app-icon name="compass" [size]="16" class="me-1" />Exploração</span>
            <strong data-ui="attack-result-energy">
              @if (result().energyCost > 0) { <span class="sh-short">−{{ result().energyCost }}</span> · }
              {{ energy() }}/{{ maxEnergy() }}
            </strong>
          </div>
          <div class="sh-bar thin"><div class="sh-bar-fill explore live" [style.width.%]="percent(energy(), maxEnergy())"></div></div>
        </div>

        <p class="outcome" [class.shown]="done()" data-ui="attack-result-outcome">{{ outcome() }}</p>
        <button #btn type="button" class="sh-btn sh-btn-block" data-ui="attack-result-next-btn" (click)="$event.stopPropagation(); next()">
          {{ done() ? 'Continuar' : 'Pular' }}
        </button>
      </section>
    </div>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: 1rem; overflow-y: auto; background: rgba(5, 3, 2, .8); }
    .box { width: 100%; max-width: 420px; animation: pop .25s ease-out; }
    .target { position: relative; text-align: center; height: 5rem; }
    .target-icon { transition: transform .5s, opacity .5s; }
    .target-icon.broken { transform: scale(1.5) rotate(25deg); opacity: .2; }
    .float { position: absolute; left: 50%; top: 0; font-size: 1.7rem; color: #fff; text-shadow: 0 0 8px #e5484d, 0 2px 3px #000; animation: float .85s ease-out both; }
    .live { transition: none; }
    .hits { list-style: none; margin: .5rem 0; padding: 0; font-size: .85rem; }
    .hits li { display: flex; justify-content: space-between; align-items: center; padding: .15rem 0; }
    .hits li, .counter, .outcome { opacity: 0; transform: translateY(6px); transition: opacity .3s, transform .3s; }
    .hits .shown, .counter.shown, .outcome.shown { opacity: 1; transform: none; }
    .counter { font-size: .85rem; padding-top: .5rem; border-top: 1px solid var(--line-2); }
    .outcome { margin: .7rem 0 0; text-align: center; color: var(--gold-2); }
    .shake { animation: shake .3s linear; }
    @keyframes pop { from { opacity: 0; transform: scale(.92); } }
    @keyframes float { from { opacity: 0; transform: translate(-50%, 2.4rem) scale(.6); } 30% { opacity: 1; transform: translate(-50%, 1rem) scale(1.15); } to { opacity: 0; transform: translate(-50%, -.6rem); } }
    @keyframes shake { 25% { transform: translateX(-7px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-4px); } }
    @media (prefers-reduced-motion: reduce) { .box, .float { animation: none; } .float { display: none; } }
  `,
})
export class AttackResultView {
  private store = inject(GameStore);
  readonly result = input.required<AttackResult>();
  readonly closed = output<void>();

  private button = viewChild.required<ElementRef<HTMLButtonElement>>('btn');
  /** Tempo de cena; tudo na tela sai dele, então pular é só ir para o fim. */
  private readonly elapsed = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  protected mult = formatMultiplier;
  protected points = formatPoints;

  protected look = computed(() => elementLook(this.result().deposit.element));
  protected maxEnergy = computed(() => this.store.player()?.exploreMaxEnergy ?? 0);

  /** Cada pilha gasta com a sua parte do dano (o total é o do servidor). */
  protected hits = computed(() => {
    const r = this.result();
    const stats = r.attackersUsed.map((stack) => {
      const info = this.store.oreMap().get(stack.oreType);
      const attack = info?.attack.find((s) => s.stage === stack.stage)?.attack ?? 0;
      const multiplier = info ? this.store.elementMultiplier(info.element, r.deposit.element) : 1;
      return { stack, multiplier, raw: stack.quantity * attack * multiplier * (1 + this.store.gemAttackBonus()) };
    });
    const damage = splitDamage(stats.map((s) => s.raw), r.damageDealt);
    return stats.map((s, index) => ({ ...s, index, damage: damage[index] }));
  });

  private hitMs = computed(() => Math.min(HIT_MS, ALL_HITS_MS / Math.max(1, this.hits().length)));
  private attackEnd = computed(() => PAUSE_MS + this.hits().length * this.hitMs());
  private total = computed(() => this.attackEnd() + PAUSE_MS + COUNTER_MS);

  protected done = computed(() => this.elapsed() >= this.total());
  /** Quantos golpes já começaram. */
  protected landed = computed(() => Math.max(0, Math.min(this.hits().length, Math.floor((this.elapsed() - PAUSE_MS) / this.hitMs()) + 1)));
  protected counterOn = computed(() => this.elapsed() >= this.attackEnd() + PAUSE_MS);
  protected lastHit = computed(() => (this.elapsed() < this.attackEnd() ? this.hits().slice(0, this.landed()).slice(-1) : []));
  protected shaking = computed(() => this.counterOn() && !this.done() && this.result().unabsorbed > 0);

  /** A defesa desce durante cada golpe e termina no valor do servidor. */
  protected defense = computed(() => {
    const r = this.result();
    if (this.elapsed() >= this.attackEnd()) return r.defenseAfter;
    const n = this.landed();
    if (n === 0) return r.defenseBefore;
    const before = this.hits().slice(0, n - 1).reduce((sum, h) => sum + h.damage, 0);
    const progress = Math.min(1, (this.elapsed() - PAUSE_MS - (n - 1) * this.hitMs()) / (this.hitMs() * 0.7));
    return Math.max(r.defenseAfter, Math.round(r.defenseBefore - before - this.hits()[n - 1].damage * progress));
  });

  protected energy = computed(() => {
    const r = this.result();
    const progress = Math.max(0, Math.min(1, (this.elapsed() - this.attackEnd() - PAUSE_MS) / (COUNTER_MS * 0.7)));
    return Math.round(r.exploreEnergyAfter + r.energyCost * (1 - progress));
  });

  protected title = computed(() => {
    if (this.done()) return this.result().broken ? 'Defesa derrubada!' : 'Ataque concluído';
    return this.counterOn() ? 'O depósito revida!' : 'Atacando...';
  });

  protected outcome = computed(() => {
    const r = this.result();
    return r.broken
      ? `${formatPoints(r.deposit.stockRemaining)} de ${oreLabel(r.deposit.oreType)} prontos para extrair.`
      : `Restam ${r.defenseAfter} de defesa.`;
  });

  protected defenders = computed(() => {
    const used = this.result().defendersUsed;
    return used.length ? ` por ${used.map((s) => this.name(s)).join(', ')}` : '';
  });

  constructor() {
    afterNextRender(() => {
      this.button().nativeElement.focus();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.elapsed.set(this.total());
        return;
      }
      const start = performance.now();
      this.timer = setInterval(() => {
        this.elapsed.set(performance.now() - start);
        if (this.done()) this.stop();
      }, TICK_MS);
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Primeiro toque pula para o resumo; com o resumo na tela, fecha. */
  protected next(): void {
    if (this.done()) {
      this.closed.emit();
      return;
    }
    this.stop();
    this.elapsed.set(this.total());
  }

  protected name(s: GemStack): string {
    return `${s.quantity}× ${oreLabel(s.oreType)} ${stageLabel(s.stage).toLowerCase()}`;
  }

  protected percent(value: number, total: number): number {
    return total > 0 ? Math.min(100, (value / total) * 100) : 0;
  }
}
