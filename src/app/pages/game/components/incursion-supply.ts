import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { CraftedStage, GemStack, GemType, Incursion, IncursionChamberResult, SendIncursionRequest, SendIncursionResult } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { describeError, messageForCode } from '../../../services/shards-errors';
import { formatPoints } from '../../../shared/deposit-info';
import { ElementIcon } from '../../../shared/element-icon';
import { formatDuration } from '../../../shared/format';
import { ControlIcon, Icon } from '../../../shared/icon';
import { endReasonLabel, routeLabel, stacksText } from '../../../shared/incursion-info';
import { ElementLook, elementLook, oreLabel, stageLabel } from '../../../shared/ore-info';
import { OreIcon } from '../../../shared/ore-icon';

/** Espera depois da última mudança antes de pedir a prévia (cada prévia conta no limite de requisições). */
const PREVIEW_DEBOUNCE_MS = 600;
const PREVIEW_RETRY_429_MS = 2500;
const LIST = new Intl.ListFormat('pt-BR');

type Side = 'attack' | 'defend';
interface Pick { ore: GemType; stage: CraftedStage; quantity: number; }
interface Row {
  ore: GemType; stage: CraftedStage; owned: number;
  /** Quanto ainda pode ser escolhido nesta lista: o que a outra lista não pegou. */
  free: number;
  picked: number; look: ElementLook; perUnit: number;
  /** Câmaras em que a gema leva vantagem e desvantagem (informativo). */
  good: string; bad: string;
}

/** Tela de carga do golem: quartzo, gemas de ataque e de defesa, com a prévia do servidor antes do envio. */
@Component({
  selector: 'app-incursion-supply',
  imports: [ControlIcon, ElementIcon, Icon, OreIcon],
  template: `
    <section class="sh-card sh-plate" data-ui="incursion-supply">
      <div class="sh-row">
        <h2 class="sh-title mb-0"><app-icon name="golem" class="me-2" />Abastecer o golem</h2>
        <button type="button" class="sh-icon-btn" aria-label="Voltar" title="Voltar" data-ui="incursion-supply-close-btn" (click)="closed.emit()">
          <app-control-icon name="close" />
        </button>
      </div>
      <p class="sh-muted mt-2 mb-1" data-ui="incursion-supply-route">{{ title() }}</p>
      <ol class="path" data-ui="incursion-supply-chambers">
        @for (c of incursion().chambers; track c.number) {
          <li><b>{{ c.number }}</b> <app-ore-icon [ore]="c.oreType" /> <app-element-icon [look]="lookOf(c.element)" /> {{ lookOf(c.element).label }} <span class="sh-muted">defesa {{ c.defense }}</span></li>
        }
      </ol>

      <button type="button" class="sh-btn-ghost mt-2" data-ui="incursion-suggest-btn" [disabled]="store.busy()" (click)="suggest()">
        <app-icon name="wand" [size]="16" /> Sugerir carga
      </button>
      <small class="sh-muted d-block mt-1">Monta uma carga com o que você tem. Você pode ajustar depois, e o que sobrar volta com o golem.</small>

      <h3 class="sh-attack-head">Quartzo</h3>
      <div class="sh-row">
        <label class="sh-muted" for="incursion-quartz">Você tem {{ quartzOwned() }}</label>
        <span class="d-flex align-items-center gap-1">
          <button type="button" class="sh-btn sh-btn-sm sh-btn-square" aria-label="Menos quartzo" data-ui="incursion-quartz-minus-btn" [disabled]="quartz() < 1" (click)="setQuartz(quartz() - incursion().fuelPerChamber)">−</button>
          <input id="incursion-quartz" class="quartz" type="text" inputmode="numeric" autocomplete="off" data-ui="incursion-quartz-input" [value]="quartz()" (input)="onQuartz($event)" />
          <button type="button" class="sh-btn sh-btn-sm sh-btn-square" aria-label="Mais quartzo" data-ui="incursion-quartz-plus-btn" [disabled]="quartz() >= quartzOwned()" (click)="setQuartz(quartz() + incursion().fuelPerChamber)">+</button>
        </span>
      </div>
      <small class="sh-muted d-block mt-1" data-ui="incursion-quartz-note">
        Cada câmara gasta {{ incursion().fuelPerChamber }}: {{ fuelTotal() }} na rota toda. As câmaras contra-atacam com {{ ratioPercent() }}% da defesa, e cada ponto
        que as gemas de defesa não absorvem gasta mais {{ perPoint() }}.
      </small>

      <div class="sh-goal mt-3" data-ui="incursion-load">
        <div class="sh-row"><span class="sh-muted">Espaço para gemas</span><strong [class.sh-short]="load() > capacity()">{{ load() }} / {{ capacity() }}</strong></div>
        <div class="sh-bar thin"><div class="sh-bar-fill stock" [style.width.%]="percent(load(), capacity())"></div></div>
      </div>

      @for (side of sides; track side.id) {
        <h3 class="sh-attack-head" [attr.data-ui]="'incursion-' + side.id + '-title'">{{ side.title }}</h3>
        @for (r of rows(side.id); track r.ore + r.stage) {
          <div class="sh-gemrow" [class.picked]="r.picked > 0" [attr.data-ui]="'incursion-' + side.id + '-row-' + r.ore + '-' + r.stage">
            <div class="sh-row">
              <span class="d-flex align-items-center gap-2 flex-wrap">
                <app-ore-icon [ore]="r.ore" /> <strong>{{ label(r.ore) }}</strong>
                <span class="sh-muted">{{ stageName(r.stage) }} ({{ r.owned }})</span>
              </span>
              <span class="d-flex align-items-center gap-1">
                <button type="button" class="sh-btn sh-btn-sm sh-btn-square" aria-label="Menos" [attr.data-ui]="'incursion-' + side.id + '-row-' + r.ore + '-' + r.stage + '-minus-btn'" [disabled]="r.picked < 1" (click)="change(side.id, r, -1)">−</button>
                <strong class="sh-dep-qty" [attr.data-ui]="'incursion-' + side.id + '-row-' + r.ore + '-' + r.stage + '-qty'">{{ r.picked }}</strong>
                <button type="button" class="sh-btn sh-btn-sm sh-btn-square" aria-label="Mais" [attr.data-ui]="'incursion-' + side.id + '-row-' + r.ore + '-' + r.stage + '-plus-btn'" [disabled]="room(r) < 1" (click)="change(side.id, r, 1)">+</button>
                <button type="button" class="sh-btn-ghost sh-mini" aria-label="Mais cinco" [attr.data-ui]="'incursion-' + side.id + '-row-' + r.ore + '-' + r.stage + '-plus5-btn'" [disabled]="room(r) < 1" (click)="change(side.id, r, 5)">+5</button>
              </span>
            </div>
            <small class="sh-muted d-block">
              <app-element-icon [look]="r.look" /> {{ r.look.label }} · {{ side.id === 'attack' ? 'ataque' : 'defesa' }} {{ points(r.perUnit) }}
              @if (r.good) { · <span class="sh-adv">{{ side.id === 'attack' ? 'vantagem' : 'resiste' }} {{ r.good }}</span> }
              @if (r.bad) { · <span class="sh-short">{{ side.id === 'attack' ? 'desvantagem' : 'fraca' }} {{ r.bad }}</span> }
            </small>
          </div>
        } @empty {
          <p class="sh-muted mb-0" [attr.data-ui]="'incursion-' + side.id + '-empty'">Nenhuma gema lapidada {{ side.id === 'attack' ? 'que ataque' : 'que defenda' }}. Lapide na Oficina.</p>
        }
      }
      <small class="sh-muted d-block mt-2">Em cada câmara o golem usa primeiro as gemas com vantagem.</small>

      <div class="sh-preview" data-ui="incursion-preview" aria-live="polite">
        <h3 class="sh-attack-head">Prévia</h3>
        @if (attackers().length === 0) {
          <p class="sh-muted mb-0" data-ui="incursion-preview-empty">Escolha ao menos uma gema de ataque.</p>
        } @else if (!fresh()) {
          <p class="sh-muted mb-0" data-ui="incursion-preview-loading"><span class="spinner-border spinner-border-sm me-2"></span>Calculando...</p>
        } @else if (previewError(); as err) {
          <p class="sh-short mb-0" data-ui="incursion-preview-error">{{ err }}</p>
        } @else if (preview(); as p) {
          <div class="sh-row">
            <span>Câmaras vencidas</span>
            <strong [class.sh-adv]="p.endReason === 'Cleared'" data-ui="incursion-preview-cleared">{{ p.chambersCleared }} de {{ incursion().chambers.length }}</strong>
          </div>
          <ul class="sh-preview-list" data-ui="incursion-preview-chambers">
            @for (c of p.chambers; track c.number) {
              <li [class.sh-muted]="!c.cleared" [attr.data-ui]="'incursion-preview-chamber-' + c.number">
                <strong [class.sh-adv]="c.cleared">{{ c.cleared ? '✓' : '✗' }} {{ c.number }}.</strong>
                @if (c.cleared) { {{ c.reward.quantity }} {{ label(c.reward.oreType) }} <small class="sh-muted d-block">gasta {{ spent(c) }}</small> } @else { não vence }
              </li>
            }
          </ul>
          @if (p.endReason !== 'Cleared') {
            <p class="sh-short mb-1" data-ui="incursion-preview-end">{{ endReason(p.endReason) }}</p>
          }
          @if (p.chambersCleared > 0) {
            <p class="mb-0" data-ui="incursion-preview-time">Volta em <strong>{{ duration(p.chambersCleared * incursion().chamberMinutes) }}</strong> com +{{ p.xpGained }} XP.</p>
            <small class="sh-muted d-block" data-ui="incursion-preview-leftovers">Sobra da carga: {{ leftovers(p) }}.</small>
          }
          @if (p.blocker; as b) {
            <p class="sh-short mt-2 mb-0" data-ui="incursion-preview-blocker">{{ blocker(b) }}</p>
          }
        }
      </div>

      <button type="button" class="sh-btn sh-btn-block" data-ui="incursion-supply-confirm-btn" [disabled]="!canConfirm()" (click)="confirm()">
        <app-icon name="golem" [size]="16" /> Enviar o golem
      </button>
      <small class="sh-muted d-block mt-1">Cada rota pode ser feita uma vez por semana.</small>
    </section>
  `,
  styles: `
    .path { list-style: none; margin: 0; padding: 0; display: grid; gap: .2rem; font-size: .85rem; }
    .path li { display: flex; align-items: center; gap: .45rem; }
    .path app-ore-icon { margin-block: 0; }
    .path b { color: var(--gold); }
    /* 16px: abaixo disso o Safari do iPhone dá zoom ao focar o campo. */
    .quartz {
      width: 6.5rem; height: 36px; padding: 0 .5rem; text-align: center; font-size: 16px; color: var(--text);
      background: var(--inset); border: 1px solid var(--line-2); border-radius: .6rem;
    }
    .quartz:focus { outline: none; border-color: var(--gold); }
  `,
})
export class IncursionSupply {
  protected store = inject(GameStore);
  readonly incursion = input.required<Incursion>();
  readonly closed = output<void>();

  protected readonly sides: { id: Side; title: string }[] = [
    { id: 'attack', title: 'Gemas de ataque' },
    { id: 'defend', title: 'Gemas de defesa (opcional)' },
  ];
  protected label = oreLabel;
  protected stageName = stageLabel;
  protected points = formatPoints;
  protected lookOf = elementLook;
  protected endReason = endReasonLabel;
  protected blocker = (code: string): string => messageForCode(code);
  protected duration = (minutes: number): string => formatDuration(minutes * 60_000);
  protected title = computed(() => routeLabel(this.incursion()));
  protected fuelTotal = computed(() => this.incursion().fuelPerChamber * this.incursion().chambers.length);
  protected ratioPercent = computed(() => formatPoints(this.incursion().counterRatio * 100));
  protected perPoint = computed(() => formatPoints(this.store.incursions()?.quartzPerCounterPoint ?? 0));

  // ---- Carga (a ordem das listas desempata o uso das gemas no servidor) ----
  protected readonly quartz = signal(0);
  protected readonly attackers = signal<Pick[]>([]);
  private readonly defenders = signal<Pick[]>([]);
  protected quartzOwned = computed(() => this.store.quantityOf('Quartz'));
  protected capacity = computed(() => this.store.incursions()?.capacity ?? 0);
  protected load = computed(() => [...this.attackers(), ...this.defenders()].reduce((sum, p) => sum + p.quantity, 0));

  private picks = (side: Side) => (side === 'attack' ? this.attackers : this.defenders);

  protected onQuartz(event: Event): void {
    const field = event.target as HTMLInputElement;
    this.setQuartz(Number(field.value.replace(/\D/g, '')));
    // O valor pode ter sido limitado sem o sinal mudar: o campo precisa mostrar o que vale.
    field.value = String(this.quartz());
  }

  protected setQuartz(value: number): void {
    this.quartz.set(Math.max(0, Math.min(this.quartzOwned(), value)));
  }

  protected rows(side: Side): Row[] {
    const other = this.picks(side === 'attack' ? 'defend' : 'attack')();
    const quantity = (list: Pick[], ore: GemType, stage: CraftedStage) => list.find((p) => p.ore === ore && p.stage === stage)?.quantity ?? 0;
    const out: Row[] = [];
    for (const it of this.store.fullInventory()) {
      if (it.stage === 'Raw' || it.oreType === 'Quartz' || it.quantity < 1) continue;
      const ore = it.oreType as GemType;
      const stage = it.stage;
      const info = this.store.oreMap().get(ore);
      const perUnit = (side === 'attack' ? info?.attack.find((s) => s.stage === stage)?.attack : info?.defense.find((s) => s.stage === stage)?.defense) ?? 0;
      if (!info || perUnit <= 0) continue;
      // No ataque a gema bate na câmara; na defesa é a câmara que bate na gema.
      const chambers = (better: boolean) =>
        chamberList(this.incursion().chambers.filter((c) => {
          const m = side === 'attack' ? this.store.elementMultiplier(info.element, c.element) : this.store.elementMultiplier(c.element, info.element);
          return better === (side === 'attack') ? m > 1 : m < 1;
        }).map((c) => c.number));
      out.push({
        ore, stage, owned: it.quantity, free: Math.max(0, it.quantity - quantity(other, ore, stage)), picked: quantity(this.picks(side)(), ore, stage),
        look: elementLook(info.element), perUnit, good: chambers(true), bad: chambers(false),
      });
    }
    return out;
  }

  /** Quantas ainda dá para pôr: o estoque livre e o espaço do golem. */
  protected room(row: Row): number {
    return Math.max(0, Math.min(row.free - row.picked, this.capacity() - this.load()));
  }

  protected change(side: Side, row: Row, delta: number): void {
    const quantity = Math.max(0, row.picked + Math.min(delta, this.room(row)));
    this.picks(side).update((list) => {
      const same = (p: Pick) => p.ore === row.ore && p.stage === row.stage;
      if (!list.some(same)) return quantity > 0 ? [...list, { ore: row.ore, stage: row.stage, quantity }] : list;
      return list.map((p) => (same(p) ? { ...p, quantity } : p)).filter((p) => p.quantity > 0);
    });
  }

  protected async suggest(): Promise<void> {
    const res = await this.store.suggestIncursion(this.incursion().id);
    if (!res || this.destroyed) return;
    if (res.attackers.length === 0) {
      this.store.notify('info', 'Com o que você tem, o golem não vence nem a primeira câmara. Lapide mais gemas ou junte quartzo.');
      return;
    }
    const picks = (list: GemStack[]): Pick[] => list.map((g) => ({ ore: g.oreType, stage: g.stage, quantity: g.quantity }));
    this.quartz.set(res.quartz);
    this.attackers.set(picks(res.attackers));
    this.defenders.set(picks(res.defenders));
  }

  // ---- Prévia (espera a última mudança, uma por vez, descarta resposta velha) ----
  private request = computed<SendIncursionRequest>(() => ({ quartz: this.quartz(), attackers: this.attackers(), defenders: this.defenders() }));
  private key = computed(() => JSON.stringify(this.request()));
  protected preview = signal<SendIncursionResult | null>(null);
  protected previewError = signal<string | null>(null);
  private previewKey = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;
  private destroyed = false;
  /** A prévia na tela corresponde à carga atual. */
  protected fresh = computed(() => this.previewKey() === this.key());

  constructor() {
    effect(() => {
      this.key();
      const has = this.attackers().length > 0;
      untracked(() => this.schedule(has ? PREVIEW_DEBOUNCE_MS : null));
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.schedule(null);
    });
  }

  private schedule(delay: number | null): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = delay === null ? null : setTimeout(() => void this.run(), delay);
  }

  private async run(): Promise<void> {
    if (this.inFlight || this.destroyed) return;
    this.inFlight = true;
    const key = this.key();
    let result: SendIncursionResult | null = null;
    let error: string | null = null;
    let limited = false;
    try {
      result = await this.store.previewIncursion(this.incursion().id, this.request());
    } catch (e) {
      const err = describeError(e);
      limited = err.status === 429;
      error = err.message;
    }
    this.inFlight = false;
    if (this.destroyed || this.attackers().length === 0) return;
    if (limited) return this.schedule(PREVIEW_RETRY_429_MS);
    // A carga mudou durante a consulta: descarta a resposta e pede a atual.
    if (key !== this.key()) return this.schedule(PREVIEW_DEBOUNCE_MS);
    this.preview.set(result);
    this.previewError.set(error);
    this.previewKey.set(key);
  }

  protected spent(c: IncursionChamberResult): string {
    return [`${c.fuel + c.counterFuel} quartzos`, stacksText([...c.attackersUsed, ...c.defendersUsed])].filter(Boolean).join(', ');
  }

  protected leftovers(p: SendIncursionResult): string {
    const { quartz, gems } = p.leftovers;
    return [quartz > 0 ? `${quartz} quartzos` : '', stacksText(gems)].filter(Boolean).join(', ') || 'nada';
  }

  protected percent = (value: number, total: number): number => (total > 0 ? Math.min(100, (value / total) * 100) : 0);

  /** Só envia o que foi previsto: prévia atual e sem bloqueio. */
  protected canConfirm = computed(() => this.attackers().length > 0 && this.fresh() && !!this.preview()?.canConfirm && !this.store.busy());

  protected async confirm(): Promise<void> {
    if (this.canConfirm()) await this.store.sendIncursion(this.incursion().id, this.request());
  }
}

/** "na câmara 1" ou "nas câmaras 1 e 3"; vazio se nenhuma. */
const chamberList = (numbers: number[]): string => (numbers.length ? `${numbers.length > 1 ? 'nas câmaras' : 'na câmara'} ${LIST.format(numbers.map(String))}` : '');
