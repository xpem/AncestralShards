import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Incursion, IncursionChamber } from '../../../models/shards.model';
import { formatOres, GameStore } from '../../../services/game.store';
import { requirementText } from '../../../shared/deposit-info';
import { ElementIcon } from '../../../shared/element-icon';
import { formatDuration } from '../../../shared/format';
import { IncursionProgress } from './incursion-progress';
import { ControlIcon, Icon } from '../../../shared/icon';
import { clearedRewards, endReasonLabel, isChamberCleared, isMissingCard, routeLabel, stacksText } from '../../../shared/incursion-info';
import { elementLook, oreLabel } from '../../../shared/ore-info';
import { OreIcon } from '../../../shared/ore-icon';

/** Cartão de uma rota: as câmaras, o andamento e a ação que o estado dela permite (abastecer, chamar de volta, coletar). */
@Component({
  selector: 'app-incursion-card',
  imports: [ControlIcon, ElementIcon, Icon, IncursionProgress, OreIcon],
  template: `
    <section class="sh-card" [class.done]="incursion().status === 'Collected'" [attr.data-ui]="ui()">
      <div class="sh-row">
        <h3 class="sh-title mb-0" [attr.data-ui]="ui() + '-title'">{{ title() }}</h3>
        <span class="sh-tag" [class.ok]="incursion().status === 'Finished'" [attr.data-ui]="ui() + '-status'">{{ status() }}</span>
      </div>
      @if (waiting()) {
        <small class="sh-muted d-block mt-1" [attr.data-ui]="ui() + '-costs'">
          <app-icon name="hourglass" [size]="16" /> {{ duration(incursion().chamberMinutes) }}, {{ incursion().fuelPerChamber }} quartzos e +{{ incursion().xpPerChamber }} XP por câmara
        </small>
      }

      @if (incursion().status === 'Running') { <app-incursion-progress [incursion]="incursion()" /> }

      <ol class="chambers" [attr.data-ui]="ui() + '-chambers'">
        @for (c of incursion().chambers; track c.number) {
          <li [class.cleared]="cleared(c)" [class.current]="c.number === current()" [class.missed]="missed(c)" [attr.data-ui]="ui() + '-chamber-' + c.number">
            <app-ore-icon [ore]="c.oreType" [size]="32" />
            <span class="chamber-main">
              <strong>{{ c.reward }} {{ ore(c.oreType) }}</strong>
              @if (isNew(c)) { <span class="sh-tag ok ms-1" title="Você ainda não tem esta carta">carta nova</span> }
              <small class="sh-muted d-block"><app-element-icon [look]="look(c)" /> {{ look(c).label }} · defesa {{ c.defense }}</small>
              @if (spent(c); as s) { <small class="sh-muted d-block" [attr.data-ui]="ui() + '-chamber-' + c.number + '-spent'">Gastou {{ s }}</small> }
            </span>
            <small class="chamber-state">{{ chamberState(c) }}</small>
          </li>
        }
      </ol>

      @switch (incursion().status) {
        @case ('Available') {
          @if (!incursion().skillAllows) {
            <small class="sh-short d-block" [attr.data-ui]="ui() + '-locked'"><app-icon name="lock" [size]="16" /> {{ lockText() }}</small>
            <button type="button" class="sh-link mt-1" [attr.data-ui]="ui() + '-skills-btn'" (click)="store.goToSkills()">Ver habilidades</button>
          } @else {
            <button type="button" class="sh-btn sh-btn-block" [attr.data-ui]="ui() + '-send-btn'" [disabled]="!incursion().canSend || store.busy()" (click)="supply.emit(incursion().id)">
              <app-icon name="backpack" [size]="16" /> Abastecer o golem
            </button>
            @if (!incursion().canSend) {
              <small class="sh-muted d-block mt-1" [attr.data-ui]="ui() + '-send-note'">O golem está ocupado com outra rota.</small>
            }
          }
        }
        @case ('Running') {
          <small class="sh-muted d-block" [attr.data-ui]="ui() + '-countdown'">{{ left() > 0 ? 'Volta em ' + time(left()) : 'Chegando...' }}</small>
          @if (!recalling()) {
            <button type="button" class="sh-btn-ghost mt-2" [attr.data-ui]="ui() + '-recall-btn'" [disabled]="store.busy() || left() <= 0" (click)="recalling.set(true)">
              <app-control-icon name="reply" /> Chamar de volta
            </button>
          } @else {
            <div class="recall" role="alert" [attr.data-ui]="ui() + '-recall-confirm'">
              <p class="mb-2">
                Chamar o golem agora? {{ gained().length ? 'Ele traz ' + ores(gained()) + ' e as sobras da carga.' : 'Ele ainda não venceu nenhuma câmara e traz só a carga que sobrou.' }}
                Os {{ incursion().fuelPerChamber }} quartzos da câmara atual se perdem, e esta rota não volta nesta semana.
              </p>
              <div class="d-flex gap-2">
                <button type="button" class="sh-btn sh-btn-sm" [attr.data-ui]="ui() + '-recall-confirm-btn'" [disabled]="store.busy() || left() <= 0" (click)="recall()">Chamar de volta</button>
                <button type="button" class="sh-btn-ghost" [attr.data-ui]="ui() + '-recall-cancel-btn'" (click)="recalling.set(false)">Deixar seguir</button>
              </div>
            </div>
          }
        }
        @case ('Finished') {
          <p class="sh-muted mb-0" [attr.data-ui]="ui() + '-end'">{{ endText() }}</p>
          <p class="mb-0" [attr.data-ui]="ui() + '-rewards'">Trouxe: <strong>{{ gained().length ? ores(gained()) : 'só a carga que sobrou' }}</strong></p>
          <app-incursion-progress class="d-block mt-2" [incursion]="incursion()" />
          <button type="button" class="sh-btn sh-btn-alt sh-btn-block" [attr.data-ui]="ui() + '-collect-btn'" [disabled]="store.busy()" (click)="store.collectIncursion(incursion().id)">
            <app-icon name="gift" [size]="16" /> Coletar
          </button>
        }
        @case ('Collected') {
          <small class="sh-muted d-block" [attr.data-ui]="ui() + '-end'">{{ endText() }} Uma nova rota chega quando a semana virar.</small>
        }
      }
    </section>
  `,
  styles: `
    .done { opacity: .7; }
    .chambers { list-style: none; margin: .7rem 0; padding: 0; display: grid; gap: .35rem; }
    .chambers li {
      display: flex; align-items: center; gap: .7rem; min-height: 52px; padding: .4rem .7rem; border-radius: .7rem;
      background: var(--inset); border: 1px solid var(--line); font-size: .9rem;
    }
    .chambers app-ore-icon { margin-block: 0; }
    .chambers .current { border-color: var(--gold); }
    .chambers .missed { opacity: .55; }
    .chamber-main { flex: 1; min-width: 0; }
    .chamber-state { flex: none; color: var(--muted); }
    .cleared .chamber-state { color: #8ff0bd; }
    .current .chamber-state { color: var(--gold); }
    .recall { margin-top: .6rem; padding: .7rem .8rem; border-radius: .8rem; background: var(--inset); border: 1px solid var(--line-2); font-size: .85rem; }
  `,
})
export class IncursionCard {
  protected store = inject(GameStore);
  readonly incursion = input.required<Incursion>();
  /** Pede ao painel para abrir a tela de carga desta rota (recebe o `id`). */
  readonly supply = output<number>();
  protected recalling = signal(false);

  protected ore = oreLabel;
  protected ores = formatOres;
  protected time = formatDuration;
  protected ui = computed(() => 'incursion-card-' + this.incursion().route);
  protected title = computed(() => routeLabel(this.incursion()));
  protected waiting = computed(() => this.incursion().status === 'Available');

  protected status = computed(() => {
    const i = this.incursion();
    switch (i.status) {
      case 'Available': return i.skillAllows ? 'Disponível' : 'Bloqueada';
      case 'Running': return 'Em andamento';
      case 'Finished': return 'Voltou';
      case 'Collected': return 'Feita';
      default: return 'Expirada';
    }
  });

  protected duration = (minutes: number): string => formatDuration(minutes * 60_000);
  protected look = (c: IncursionChamber) => elementLook(c.element);
  protected isNew = (c: IncursionChamber): boolean => this.incursion().status !== 'Collected' && isMissingCard(this.store.collection(), c.oreType);

  // ---- Andamento (a câmara vencida e o contador seguem o relógio do servidor) ----

  protected cleared = (c: IncursionChamber): boolean => isChamberCleared(c, this.store.nowMs());
  /** A câmara em que o golem está agora. */
  protected current = computed(() => {
    const i = this.incursion();
    if (i.status !== 'Running') return null;
    return i.chambers.find((c) => c.endsAtUtc && !this.cleared(c))?.number ?? null;
  });
  /** O golem já saiu e não vence esta câmara. */
  protected missed = (c: IncursionChamber): boolean => !!this.incursion().sentAtUtc && !c.endsAtUtc && !c.cleared;

  protected chamberState(c: IncursionChamber): string {
    if (this.cleared(c)) return '✓ vencida';
    if (c.number === this.current()) return time(c.endsAtUtc, this.store.nowMs());
    if (!this.missed(c)) return '';
    return this.incursion().status === 'Running' ? 'não chega' : 'não venceu';
  }

  /** O gasto de uma câmara já vencida. */
  protected spent(c: IncursionChamber): string {
    if (!this.cleared(c) || !this.incursion().load) return '';
    return [`${(c.fuel ?? 0) + (c.counterFuel ?? 0)} quartzos`, stacksText(c.gemsUsed ?? [])].filter(Boolean).join(', ');
  }

  protected left = computed(() => Date.parse(this.incursion().endsAtUtc ?? '') - this.store.nowMs());
  protected gained = computed(() => clearedRewards(this.incursion(), this.store.nowMs()));

  protected endText = computed(() => {
    const i = this.incursion();
    const cleared = i.chambers.filter((c) => c.cleared).length;
    const why = i.endReason ? endReasonLabel(i.endReason) : '';
    return i.endReason === 'Cleared' ? why : `${why} Câmaras vencidas: ${cleared} de ${i.chambers.length}.`;
  });

  /** O que falta para liberar a rota: o nível da skill e, para o próximo nível, o pré-requisito que o servidor informa. */
  protected lockText = computed(() => {
    const { route } = this.incursion();
    const skill = this.store.skill('Incursions');
    const base = `Exige Incursões nível ${route}`;
    const req = skill && skill.level + 1 === route ? skill.nextRequirement : null;
    return req && !req.met ? `${base} (${requirementText(req)}).` : `${base}.`;
  });

  protected async recall(): Promise<void> {
    await this.store.recallIncursion(this.incursion().id);
    this.recalling.set(false);
  }
}

const time = (iso: string | null, nowMs: number): string => (iso ? formatDuration(Date.parse(iso) - nowMs) : '');
