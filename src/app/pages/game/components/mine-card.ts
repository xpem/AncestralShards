import { Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { formatOres, GameStore, MineView } from '../../../services/game.store';
import { formatDuration } from '../../../shared/format';
import { MINE_NAME_MAX, mineLabel, normalizeMineName } from '../../../shared/mine-name';
import { oreColor, oreLabel } from '../../../shared/ore-info';
import { OwnVeinPanel } from './own-vein';
import { ProductionPanel } from './production-panel';
import { ControlIcon, Icon } from '../../../shared/icon';

@Component({
  selector: 'app-mine-card',
  imports: [ControlIcon, Icon, OwnVeinPanel, ProductionPanel],
  template: `
    <section class="sh-card mine-card" [style.--ore]="oreColor()" [attr.data-ui]="'mine-card-' + mine().mineNumber">
      <div class="sh-row">
        <div class="mine-heading">
          <div class="mine-names">
            <h2 class="sh-title mine-name" [title]="label()">{{ label() }}</h2>
            @if (mine().name) {
              <small class="sh-muted mine-number">Mina {{ mine().mineNumber }}</small>
            }
          </div>
          @if (canRename() && !renaming()) {
            <button type="button" class="mine-rename-btn" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-rename-btn'"
                    [attr.aria-label]="'Renomear ' + label()" title="Renomear" (click)="renaming.set(true)">
              <app-control-icon name="edit" />
            </button>
          }
        </div>
        <button type="button" class="sh-tag sh-tag-btn" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-production-btn'" [attr.aria-expanded]="showProduction()" (click)="showProduction.set(!showProduction())">
          {{ production() }} <app-control-icon [name]="showProduction() ? 'up' : 'down'" />
        </button>
      </div>

      @if (renaming()) {
        <form class="mine-rename" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-rename'" (submit)="saveName($event)" (keydown.escape)="renaming.set(false)">
          <input #nameInput type="text" class="mine-rename-input" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-name-input'" aria-label="Nome da mina"
                 autocomplete="off" enterkeyhint="done" [maxLength]="nameMax" [value]="mine().name ?? ''" [placeholder]="'Mina ' + mine().mineNumber" />
          <button type="submit" class="sh-btn sh-btn-sm" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-rename-save-btn'" [disabled]="store.busy()">Salvar</button>
          <button type="button" class="sh-icon-btn" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-rename-cancel-btn'" aria-label="Cancelar" title="Cancelar" (click)="renaming.set(false)">
            <app-control-icon name="close" />
          </button>
          <small class="sh-muted">Até {{ nameMax }} caracteres. Deixe vazio para voltar a "Mina {{ mine().mineNumber }}".</small>
        </form>
      }

      @if (showProduction()) {
        <app-production-panel [mine]="mine()" (done)="showProduction.set(false)" />
      }

      <div class="sh-row mt-3" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-cart'">
        <span class="sh-muted">Vagonete</span>
        <strong class="mine-count">≈ {{ cart() }} / {{ mine().cartCapacity }}</strong>
      </div>
      <div class="sh-bar" role="progressbar" [attr.aria-valuenow]="cart()" aria-valuemin="0" [attr.aria-valuemax]="mine().cartCapacity">
        <div class="sh-bar-fill cart" [style.width.%]="percent()"></div>
      </div>
      <small class="sh-muted">{{ cartCaption() }}</small>

      <div class="mine-upgrade" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-upgrade'">
        <div class="sh-row">
          <span class="mine-upgrade-title">Vagonete <b>nv. {{ mine().cartLevel }}</b></span>
          @if (upgrade(); as up) {
            @if (up.next) {
              <button type="button" class="sh-btn-ghost" [class.ready]="canUpgrade()" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-upgrade-btn'" [disabled]="!canUpgrade() || store.busy()"
                      (click)="store.upgradeCart(mine().mineNumber)">
                <app-control-icon name="upgrade" /> Ampliar
              </button>
            } @else {
              <span class="sh-tag ok">nível máximo</span>
            }
          }
        </div>
        @if (upgrade()?.next; as next) {
          <small class="sh-muted d-block mt-2">
            Nv. {{ next.level }}: capacidade {{ next.capacity }}@if (fillHours(next.capacity); as h) { (enche em ~{{ h }} h)} · custo {{ costText() }}
          </small>
          @if (!next.skillAllows) {
            <small class="sh-muted d-block">
              Use um ponto de habilidade em Vagonete para liberar este nível.
              <a href="#habilidades" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-skills-link'" (click)="goToSkills($event)">Ver habilidades</a>
            </small>
          } @else if (!next.canAfford) {
            <small class="sh-short d-block">Faltam {{ missingText() }}.</small>
          }
        }
      </div>

      @if (mine().vein; as vein) {
        <app-own-vein [mine]="mine()" [vein]="vein" />
      }

      <div class="sh-actions" [class.single]="store.hasVeins()" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-actions'">
        @if (!store.hasVeins()) {
        <button type="button" class="sh-btn" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-mine-x10-btn'" [disabled]="!canMine()" aria-label="Minerar até 10 vezes" title="Minerar até 10 vezes" (click)="store.mine(mine().mineNumber, 10)">
          <app-icon name="pickaxe" [size]="16" /> ×10
        </button>
        }
        <button type="button" class="sh-btn sh-btn-alt" [attr.data-ui]="'mine-card-' + mine().mineNumber + '-collect-btn'" [disabled]="!canCollect() || store.busy()" (click)="store.collectCart(mine().mineNumber)">
          <app-icon name="minecart" [size]="16" /> Coletar
        </button>
      </div>
    </section>
  `,
})
export class MineCard {
  protected store = inject(GameStore);
  readonly mine = input.required<MineView>();
  protected showProduction = signal(false);

  protected readonly nameMax = MINE_NAME_MAX;
  protected label = computed(() => mineLabel(this.mine()));
  /** Servidor antigo não manda `name`: sem a rota, o botão não aparece. */
  protected canRename = computed(() => this.mine().name !== undefined);
  protected renaming = signal(false);
  private nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  constructor() {
    // Ao abrir a edição, o campo já recebe o foco com o nome atual selecionado.
    effect(() => {
      const el = this.nameInput()?.nativeElement;
      el?.focus();
      el?.select();
    });
  }

  /** Em erro o campo continua aberto, com o texto digitado. */
  protected async saveName(ev: Event): Promise<void> {
    ev.preventDefault();
    const el = this.nameInput()?.nativeElement;
    if (!el || this.store.busy()) return;
    const name = normalizeMineName(el.value);
    if (name === (this.mine().name ?? null) || (await this.store.renameMine(this.mine().mineNumber, name))) this.renaming.set(false);
  }

  protected oreColor = computed(() => oreColor(this.mine().production));
  protected production = computed(() => oreLabel(this.mine().production));
  protected cart = computed(() => this.store.cartNow(this.mine()));
  protected percent = computed(() => {
    const cap = this.mine().cartCapacity;
    return cap > 0 ? (this.cart() / cap) * 100 : 0;
  });

  /** Minerar enche o vagonete: sem espaço, só depois de coletar. */
  protected canMine = computed(() => this.store.availableEnergy() >= 1 && this.store.cartSpace(this.mine()) >= 1);

  /** A taxa dos visitantes sai na mesma coleta, mesmo com o vagonete vazio. */
  protected canCollect = computed(() => this.cart() >= 1 || !!this.mine().vein?.fee?.length);

  protected upgrade = computed(() => this.store.cartUpgrades().find((u) => u.mineNumber === this.mine().mineNumber) ?? null);
  protected canUpgrade = computed(() => {
    const next = this.upgrade()?.next;
    return !!next && next.skillAllows && next.canAfford;
  });
  /** Horas para o vagonete vazio encher sozinho: mostra se a ampliação serve para o ritmo de visitas do jogador. */
  protected fillHours = (capacity: number): number => {
    const rate = this.mine().oresPerMinute;
    return rate > 0 ? Math.round(capacity / rate / 60) : 0;
  };
  protected costText = computed(() => formatOres(this.upgrade()?.next?.cost ?? []));
  protected missingText = computed(() => {
    const cost = this.upgrade()?.next?.cost ?? [];
    const missing = cost
      .map((c) => ({ oreType: c.oreType, quantity: c.quantity - this.store.quantityOf(c.oreType) }))
      .filter((c) => c.quantity > 0);
    return formatOres(missing);
  });

  protected goToSkills(ev: Event): void {
    ev.preventDefault();
    this.store.goToSkills();
  }

  protected cartCaption = computed(() => {
    const m = this.mine();
    if (this.cart() >= m.cartCapacity) return `Vagonete cheio: colete para ${this.store.hasVeins() ? '' : 'minerar e para '}a mina voltar a produzir.`;
    if (!m.cartFullAtUtc) return 'Esta mina não produz sozinha.';
    return `Enche em ${formatDuration(Date.parse(m.cartFullAtUtc) - this.store.nowMs())}`;
  });
}
