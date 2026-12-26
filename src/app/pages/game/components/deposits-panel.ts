import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { OreAmount } from '../../../models/shards.model';
import { GameStore, formatOres } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { requirementText } from '../../../shared/deposit-info';
import { formatDuration } from '../../../shared/format';
import { ElementIcon } from '../../../shared/element-icon';
import { elementLook, formatMultiplier } from '../../../shared/ore-info';
import { AttackPanel } from './attack-panel';
import { AttackResultView } from './attack-result';
import { DepositCard } from './deposit-card';
import { ExploreBar } from './explore-bar';

const LIST = new Intl.ListFormat('pt-BR');

/** Aba de depósitos: barra de exploração, ofertas da semana, depósitos em andamento e a tela de ataque. */
@Component({
  selector: 'app-deposits-panel',
  imports: [AttackPanel, AttackResultView, DepositCard, ElementIcon, ExploreBar, Icon],
  template: `
    @if (store.attackResult(); as res) {
      <app-attack-result [result]="res" (closed)="closeResult(res.broken)" />
    }
    @if (store.deposits(); as d) {
      @if (attacking(); as dep) {
        <app-attack-panel [deposit]="dep" (closed)="attackingId.set(null)" />
      } @else {
        <app-explore-bar />

        <section class="sh-card sh-plate" data-ui="deposits-panel" style="margin-top: 10px" >
          <div class="sh-row">
            <h2 class="sh-title mb-0"><app-icon name="chest" class="me-2" />Depósitos</h2>
            <span class="sh-muted" title="Tempo até as ofertas mudarem" data-ui="deposits-countdown">
              <app-icon name="hourglass" [size]="16" /> {{ countdown() }}
            </span>
          </div>
          <p class="sh-muted mt-2 mb-1" data-ui="deposits-open">Abertos {{ d.openCount }}/{{ d.maxOpen }}</p>
          <p class="sh-muted mb-1" data-ui="deposits-rerolls">
            @if (d.rerolls.freeLeft > 0) {
              {{ d.rerolls.freeLeft }} {{ d.rerolls.freeLeft === 1 ? 'troca grátis' : 'trocas grátis' }} nesta semana
            } @else if (d.rerolls.nextCost; as cost) {
              Próxima troca: {{ formatCost(cost) }}
            }
          </p>
          <p class="sh-muted mb-1" data-ui="deposits-tiers">
            Raridades liberadas: {{ d.unlockedTier }}/{{ d.maxTier }}
            @if (nextTierHint(); as hint) {
              · <span data-ui="deposits-tiers-hint">{{ hint }}</span>
            }
          </p>
          <button type="button" class="sh-link" data-ui="deposits-guide-btn" [attr.aria-expanded]="showGuide()" (click)="showGuide.set(!showGuide())">
            {{ showGuide() ? 'Esconder' : 'Ver' }} guia de chacras
          </button>
          @if (showGuide()) {
            <ul class="sh-guide" data-ui="deposits-guide">
              @for (g of guide(); track g.text) {
                <li><app-element-icon [look]="g.look" /> {{ g.text }}</li>
              }
            </ul>
          }
        </section>

        <h3 class="sh-attack-head" data-ui="deposits-offers-title">Ofertas da semana</h3>
        @if (offers().length === 0) {
          <p class="sh-muted" data-ui="deposits-offers-empty">Nenhuma oferta intocada. Novas ofertas chegam quando a semana virar.</p>
        } @else {
          <div class="sh-grid sh-trio" data-ui="deposits-offers">
            @for (dep of offers(); track dep.id) {
              <app-deposit-card [deposit]="dep" (attack)="attackingId.set($event)" />
            }
          </div>
        }

        @if (ongoing().length > 0) {
          <h3 class="sh-attack-head" data-ui="deposits-ongoing-title">Em andamento</h3>
          <div class="sh-grid sh-trio" data-ui="deposits-ongoing">
            @for (dep of ongoing(); track dep.id) {
              <app-deposit-card [deposit]="dep" (attack)="attackingId.set($event)" />
            }
          </div>
        }
      }
    }
  `,
})
export class DepositsPanel implements OnInit, OnDestroy {
  protected store = inject(GameStore);
  protected attackingId = signal<number | null>(null);
  protected showGuide = signal(false);

  /** Só abre a tela de ataque enquanto o servidor ainda diz que dá para atacar (fecha sozinha ao derrubar a defesa). */
  protected attacking = computed(() => {
    const id = this.attackingId();
    const dep = id === null ? null : (this.store.deposits()?.items.find((x) => x.id === id) ?? null);
    return dep && dep.canAttack ? dep : null;
  });

  protected offers = computed(() => this.store.deposits()?.items.filter((x) => x.status === 'Sealed') ?? []);
  protected ongoing = computed(() => this.store.deposits()?.items.filter((x) => x.status !== 'Sealed' && x.status !== 'Expired') ?? []);

  protected countdown = computed(() => {
    const d = this.store.deposits();
    return d ? formatDuration(Date.parse(d.resetsAtUtc) - this.store.nowMs()) : '';
  });

  /** Quem cada chacra vence, lido da matriz do servidor (não presume quantos chacras existem nem a regra entre eles). */
  protected guide = computed(() => {
    const wins = (this.store.combat()?.effectiveness ?? []).filter((e) => e.multiplier > 1);
    return [...new Set(wins.map((e) => e.attacker))].map((attacker) => {
      const look = elementLook(attacker);
      const mine = wins.filter((e) => e.attacker === attacker);
      const groups = [...new Set(mine.map((e) => e.multiplier))].map((m) => {
        const losers = mine.filter((e) => e.multiplier === m).map((e) => elementLook(e.defender).label);
        return `${LIST.format(losers)} (${formatMultiplier(m)})`;
      });
      return { look, text: `${look.label} vence ${groups.join('; ')}` };
    });
  });

  protected formatCost = (cost: OreAmount): string => formatOres([cost]);

  /** Como liberar a próxima raridade (o pré-requisito vem da skill `Deposits`, no servidor). */
  protected nextTierHint = computed(() => {
    const d = this.store.deposits();
    const skill = this.store.skill('Deposits');
    if (!d || !skill || d.unlockedTier >= d.maxTier) return '';
    const req = skill.nextRequirement;
    if (!req) return `a habilidade Depósitos nível ${skill.level + 1} libera a raridade ${d.unlockedTier + 1}`;
    const need = requirementText(req);
    if (!req.met) return `para a raridade ${d.unlockedTier + 1}: Depósitos nível ${skill.level + 1} exige ${need}`;
    return `use um ponto em Depósitos para liberar a raridade ${d.unlockedTier + 1}`;
  });

  protected closeResult(broken: boolean): void {
    this.store.attackResult.set(null);
    if (broken) this.attackingId.set(null);
  }

  ngOnInit(): void {
    void this.store.loadFullInventory();
  }

  ngOnDestroy(): void {
    this.store.attackResult.set(null);
  }
}
