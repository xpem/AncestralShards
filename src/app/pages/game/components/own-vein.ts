import { Component, computed, inject, input } from '@angular/core';
import { OwnVein } from '../../../models/shards.model';
import { formatOres, GameStore, MineView } from '../../../services/game.store';
import { ControlIcon, Icon } from '../../../shared/icon';
import { mineLabel } from '../../../shared/mine-name';

/** O veio de uma mina do jogador: quem está nela, a taxa cobrada, o que há a receber e a ampliação. */
@Component({
  selector: 'app-own-vein',
  imports: [ControlIcon, Icon],
  template: `
    <div class="mine-upgrade" [attr.data-ui]="ui('vein')">
      <div class="sh-row">
        <span class="mine-upgrade-title">Veio @if (upgrade(); as up) { <b>nv. {{ up.veinLevel }}</b> }</span>
        @if (upgrade(); as up) {
          @if (up.next) {
            <button type="button" class="sh-btn-ghost" [class.ready]="canUpgrade()" [attr.data-ui]="ui('upgrade-vein-btn')" [attr.aria-label]="'Ampliar o veio de ' + label()"
                    [disabled]="!canUpgrade() || store.busy()" (click)="store.upgradeVein(mine().mineNumber)">
              <app-control-icon name="upgrade" /> Ampliar
            </button>
          } @else {
            <span class="sh-tag ok">nível máximo</span>
          }
        }
      </div>

      <p class="who">
        <span class="sh-muted">{{ vein().remaining }}/{{ vein().capacity }}</span>
        @if (vein().occupant; as who) {
          <span class="visitor"><app-icon name="pickaxe" [size]="16" /> {{ who.name }} está minerando aqui</span>
        } @else {
          <span class="sh-muted">sem visitantes</span>
        }
      </p>

      @if (upgrade()?.next; as next) {
        <small class="sh-muted d-block">Nv. {{ next.level }}: veio de {{ next.capacity }} · custo {{ ores(next.cost) }}</small>
        @if (!next.skillAllows) {
          <small class="sh-muted d-block">
            Use um ponto de habilidade em Veio Profundo para liberar este nível.
            <a href="#habilidades" [attr.data-ui]="ui('vein-skills-link')" (click)="goToSkills($event)">Ver habilidades</a>
          </small>
        } @else if (!next.canAfford) {
          <small class="sh-short d-block">Faltam {{ missing() }}.</small>
        }
      }

      @if (vein().feePercent !== undefined && fees().length > 1) {
        <div class="sh-row fee">
          <label [attr.for]="ui('fee-select')">Taxa dos visitantes</label>
          <select [id]="ui('fee-select')" [attr.data-ui]="ui('fee-select')" [disabled]="store.busy()" (change)="setFee($event)">
            @for (f of fees(); track f) {
              <option [value]="f" [selected]="f === vein().feePercent">{{ f ? f + '%' : 'Sem taxa' }}</option>
            }
          </select>
        </div>
        @if (vein().occupant) {
          <small class="sh-muted d-block" [attr.data-ui]="ui('fee-note')">A mudança vale para o próximo visitante. Quem já está aqui mantém a taxa de quando entrou.</small>
        }
      }
      @if (vein().fee?.length) {
        <small class="receive d-block" [attr.data-ui]="ui('fee-ores')">Taxa a receber: {{ ores(vein().fee!) }}</small>
      }
    </div>
  `,
  styles: `
    .who { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .15rem .75rem; margin: .4rem 0; font-size: .82rem; }
    .visitor { min-width: 0; overflow-wrap: anywhere; color: var(--gold-2); }
    .fee { margin-top: .6rem; font-size: .82rem; }
    /* 16px: abaixo disso o Safari do iPhone dá zoom ao focar o campo. */
    select { min-height: 36px; padding: 0 .5rem; font-size: 16px; color: var(--text); background: var(--inset); border: 1px solid var(--line-2); border-radius: .6rem; }
    option { color: #222; background: #fff; }
    .receive { margin-top: .5rem; color: var(--gold-2); }
  `,
})
export class OwnVeinPanel {
  protected store = inject(GameStore);
  readonly mine = input.required<MineView>();
  readonly vein = input.required<OwnVein>();

  protected ores = formatOres;
  protected ui = (part: string): string => `mine-card-${this.mine().mineNumber}-${part}`;
  protected label = computed(() => mineLabel(this.mine()));
  protected fees = computed(() => Array.from({ length: (this.store.maxVeinFee() ?? 0) + 1 }, (_, i) => i));

  protected upgrade = computed(() => this.store.veinUpgrades().find((u) => u.mineNumber === this.mine().mineNumber) ?? null);
  protected canUpgrade = computed(() => {
    const next = this.upgrade()?.next;
    return !!next && next.skillAllows && next.canAfford;
  });
  protected missing = computed(() =>
    formatOres(
      (this.upgrade()?.next?.cost ?? [])
        .map((c) => ({ oreType: c.oreType, quantity: c.quantity - this.store.quantityOf(c.oreType) }))
        .filter((c) => c.quantity > 0),
    ),
  );

  /** Em erro, o campo volta à taxa que vale: o estado não mudou, então a tela não se corrige sozinha. */
  protected async setFee(ev: Event): Promise<void> {
    const el = ev.target as HTMLSelectElement;
    if (!(await this.store.setVeinFee(this.mine().mineNumber, Number(el.value)))) el.value = String(this.vein().feePercent ?? 0);
  }

  protected goToSkills(ev: Event): void {
    ev.preventDefault();
    this.store.goToSkills();
  }
}
