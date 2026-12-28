import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CollectionEntry, ItemStage } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { bestStage, canClaimStage } from '../../../shared/collection';
import { formatPoints } from '../../../shared/deposit-info';
import { ElementIcon } from '../../../shared/element-icon';
import { elementLook, formatMultiplier, oreColor, oreImage, oreLabel, rewardText, stageLabel } from '../../../shared/ore-info';
import { Tilt } from '../../../shared/tilt';
import { Icon } from '../../../shared/icon';

const LIST = new Intl.ListFormat('pt-BR');

/** Imagens que faltam no servidor: evita pedi-las de novo a cada abertura da aba. */
const missingImages = new Set<string>();

/** Carta de um minério. Bloqueada: silhueta e a dica de onde obter. Desbloqueada: inclina com o dedo ou o mouse e avisa ao ser tocada. Com `open`, mostra os detalhes (é a versão do modal). */
@Component({
  selector: 'app-ore-card',
  imports: [ElementIcon, Icon, NgTemplateOutlet, Tilt],
  host: { '[class.open]': 'open()' },
  template: `
    <div class="card-area" [appTilt]="!!best()">
      <article class="card-frame" [class]="frame()" [style.--ore]="best() ? color() : 'var(--muted)'" [attr.data-ui]="ui()">
        <div class="card-body-in">
          @if (open()) {
            <div class="card-face"><ng-container [ngTemplateOutlet]="face" /></div>
          } @else {
            <button type="button" class="card-face" [disabled]="!best()" [attr.aria-haspopup]="best() ? 'dialog' : null" [attr.data-ui]="ui() + '-open-btn'" (click)="opened.emit()">
              <ng-container [ngTemplateOutlet]="face" />
            </button>
          }
          <ng-template #face>
            <span class="card-art" [class.locked]="!best()">
              @if (imageFailed()) {
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <path fill="var(--ore)" d="M50 6 78 32 70 80 50 94 30 80 22 32Z" />
                  <path fill="#fff" opacity=".35" d="M50 6 22 32 42 38Z" />
                  <path fill="#fff" opacity=".16" d="M22 32 42 38 50 94 30 80Z" />
                  <path fill="#000" opacity=".22" d="M78 32 58 38 50 94 70 80Z" />
                </svg>
              } @else {
                <img [src]="image()" alt="" draggable="false" (error)="onImageError()" />
              }
            </span>
            <strong class="card-name" [attr.data-ui]="ui() + '-name'">{{ best() ? name() : '???' }}</strong>
            <span class="card-marks">
              @for (s of entry().stages; track s.stage) {
                <span class="card-mark" role="img" [class.on]="s.obtained" [title]="markText(s.stage, s.obtained)" [attr.aria-label]="markText(s.stage, s.obtained)"></span>
              }
            </span>
            @if (hasReward() && !open()) {
              <span class="card-gift" role="img" aria-label="Recompensa para resgatar" title="Recompensa para resgatar" [attr.data-ui]="ui() + '-gift'"><app-icon name="gift" [size]="16" /></span>
            }
            @if (isNew() && !open()) {
              <span class="card-new" [attr.data-ui]="ui() + '-new'">Nova</span>
            }
          </ng-template>
  
          @if (!best()) {
            <small class="sh-muted card-hint" [attr.data-ui]="ui() + '-hint'">{{ sources() }}</small>
          } @else if (open()) {
            <div class="card-details" [attr.data-ui]="ui() + '-details'">
              @if (info(); as o) {
                <div class="d-flex flex-wrap gap-1">
                  <span class="sh-tag"><app-element-icon [look]="element()" /> {{ element().label }}</span>
                  @if (o.rarity) { <span class="sh-tag">Raridade {{ o.rarity }}</span> }
                </div>
                <table class="card-stats" [attr.data-ui]="ui() + '-stats'">
                  <thead><tr><th scope="col">Acabamento</th><th scope="col">Ataque</th><th scope="col">Defesa</th></tr></thead>
                  <tbody>
                    @for (s of entry().stages; track s.stage) {
                      <tr [class.off]="!s.obtained">
                        <th scope="row">{{ stage(s.stage) }}</th><td>{{ attack(s.stage) }}</td><td>{{ defense(s.stage) }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
                @if (advantages(); as adv) {
                  <small class="sh-adv d-block" [attr.data-ui]="ui() + '-advantage'"><app-icon name="star" [size]="16" /> Vantagem contra {{ adv }}</small>
                }
              }
              <ul class="card-rewards" [attr.data-ui]="ui() + '-rewards'">
                @for (s of entry().stages; track s.stage) {
                  <li [class.off]="!s.obtained" [attr.data-ui]="ui() + '-reward-' + s.stage">
                    <span>{{ stage(s.stage) }} <small class="sh-reward d-block">{{ reward(s.reward) }}</small></span>
                    @if (canClaim(s)) {
                      <button type="button" class="sh-btn sh-btn-alt" [disabled]="store.busy()" [attr.aria-label]="'Resgatar recompensa: ' + stage(s.stage)"
                              [attr.data-ui]="ui() + '-claim-' + s.stage + '-btn'" (click)="store.claimCard(entry().oreType, s.stage)">
                        <app-icon name="gift" [size]="16" /> Resgatar
                      </button>
                    } @else if (s.claimed) {
                      <span class="sh-tag">Resgatada</span>
                    } @else {
                      <span role="img" aria-label="Falta obter"><app-icon name="lock" [size]="16" /></span>
                    }
                  </li>
                }
              </ul>
              <small class="sh-muted d-block" [attr.data-ui]="ui() + '-sources'">{{ sources() }}</small>
            </div>
          }
        </div>
      </article>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    /* pan-y: arrastar na vertical continua rolando a página. */
    .card-area { height: 100%; perspective: 700px; touch-action: pan-y; user-select: none; -webkit-touch-callout: none; }
    .card-frame {
      --max: 13deg; position: relative; height: 100%; padding: 4px; border-radius: 1rem; background: var(--line);
      transform: rotateX(calc(var(--tilt-y, 0) * -1 * var(--max))) rotateY(calc(var(--tilt-x, 0) * var(--max))); transition: transform .45s ease-out;
    }
    :host(.open) .card-frame { --max: 6deg; }
    .tilting .card-frame, .tilting .card-art > * { transition-duration: .1s; }
    /* Reflexo: discreto na bruta, dourado na polida, arco-íris na facetada. */
    .card-frame::after {
      content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity .3s;
      background: radial-gradient(circle at calc(50% + var(--tilt-x, 0) * 50%) calc(50% + var(--tilt-y, 0) * 50%), var(--shine, rgba(255, 255, 255, .13)), transparent 60%);
    }
    .tilting .card-frame::after { opacity: 1; }
    /* Aberta, o reflexo passa por cima do texto: mais fraco para não atrapalhar a leitura. */
    :host(.open) .tilting .card-frame::after { opacity: .45; }
    .polished { --shine: rgba(255, 217, 120, .38); }
    .card-frame.faceted::after {
      mix-blend-mode: screen;
      background: linear-gradient(115deg, transparent 32%, #ff5f8f66 40%, #ffe28a66 46%, #6dffc066 52%, #64b5ff66 58%, #b98aff66 64%, transparent 72%)
        calc(50% - var(--tilt-x, 0) * 50%) calc(50% - var(--tilt-y, 0) * 50%) / 220% 220%;
    }
    .card-frame.raw { background: linear-gradient(135deg, #6d675f, #46413b 45%, #7a736a); }
    .card-frame.polished { background: linear-gradient(135deg, #b87413, var(--gold-2) 45%, #c98a1e); box-shadow: 0 0 12px rgba(245, 185, 66, .25); }
    .card-frame.faceted {
      background: linear-gradient(115deg, #ff8fb1, #ffe28a, #8affc9, #7cc4ff, #c79bff, #ff8fb1) 0 50% / 300% 100%;
      box-shadow: 0 0 14px rgba(160, 200, 255, .35); animation: card-foil 6s linear infinite;
    }
    @keyframes card-foil { to { background-position: 150% 50%; } }
    @media (prefers-reduced-motion: reduce) { .card-frame.faceted { animation: none; } }
    .card-body-in { height: 100%; padding: .6rem; border-radius: .8rem; background: linear-gradient(180deg, var(--surface-2), var(--inset)); }
    .card-face {
      position: relative; display: flex; flex-direction: column; align-items: center; gap: .35rem; width: 100%; padding: 0;
      background: none; border: 0; color: var(--text);
    }
    .card-face:focus-visible { outline: 2px solid var(--gold-2); outline-offset: 2px; border-radius: .6rem; }
    .card-art {
      display: grid; place-items: center; width: 100%; height: 116px; border-radius: .6rem;
      background: radial-gradient(circle closest-side, color-mix(in srgb, var(--ore) 38%, transparent), transparent);
    }
    /* Múltiplos de 16: cada pixel da arte ocupa pixels inteiros na tela. */
    .card-art img, .card-art svg { width: 96px; height: 96px; image-rendering: pixelated; }
    /* O cristal anda um pouco mais que a carta: dá profundidade. */
    .card-art > * { transform: translate(calc(var(--tilt-x, 0) * 7px), calc(var(--tilt-y, 0) * 7px)); transition: transform .45s ease-out; }
    :host(.open) .card-art { height: 196px; }
    :host(.open) .card-art img, :host(.open) .card-art svg { width: 176px; height: 176px; }
    .card-art.locked img, .card-art.locked svg { filter: brightness(0); opacity: .75; }
    .card-name { font-family: var(--font-title); letter-spacing: .04em; }
    .card-marks { display: flex; gap: .5rem; padding: .15rem 0; }
    .card-mark { width: 10px; height: 10px; transform: rotate(45deg); border-radius: 2px; border: 1px solid var(--muted); }
    .card-mark.on { background: var(--gold); border-color: var(--gold); }
    .card-new {
      position: absolute; top: 0; right: 0; padding: .1rem .5rem; border-radius: 999px; font-size: .7rem; font-weight: 700;
      background: var(--gold); color: #2a1704;
    }
    .card-gift {
      position: absolute; top: 0; left: 0; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%;
      font-size: .75rem; background: var(--gold); color: #2a1704;
    }
    .card-hint { display: block; margin-top: .3rem; text-align: center; }
    .card-details { display: grid; gap: .5rem; margin-top: .7rem; padding-top: .7rem; border-top: 1px solid var(--line); }
    .card-stats { width: 100%; font-size: .85rem; }
    .card-stats th { font-weight: 500; }
    .card-stats thead th { color: var(--muted); font-size: .75rem; }
    .card-stats td, .card-stats thead th:not(:first-child) { text-align: right; }
    .card-stats .off, .card-rewards .off { opacity: .55; }
    .card-rewards { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; font-size: .85rem; }
    .card-rewards li { display: flex; align-items: center; justify-content: space-between; gap: .5rem; min-height: 40px; }
  `,
})
export class OreCard {
  protected store = inject(GameStore);
  readonly entry = input.required<CollectionEntry>();
  readonly open = input(false);
  readonly opened = output<void>();

  protected stage = stageLabel;
  protected reward = rewardText;
  protected canClaim = canClaimStage;
  protected ui = computed(() => (this.open() ? 'ore-modal-' : 'ore-card-') + this.entry().oreType);
  protected name = computed(() => oreLabel(this.entry().oreType));
  protected color = computed(() => oreColor(this.entry().oreType));
  protected best = computed(() => bestStage(this.entry()));
  /** Borda da carta: a do melhor acabamento. */
  protected frame = computed(() => (this.best() ?? 'locked').toLowerCase());
  protected isNew = computed(() => this.store.newCards().has(this.entry().oreType));
  protected hasReward = computed(() => this.entry().stages.some(canClaimStage));
  protected info = computed(() => this.store.oreMap().get(this.entry().oreType));
  protected element = computed(() => elementLook(this.info()?.element ?? ''));

  // ---- Imagem ----

  protected image = computed(() => oreImage(this.entry().oreType));
  private failed = signal<string | null>(null);
  protected imageFailed = computed(() => this.failed() === this.image() || missingImages.has(this.image()));

  protected onImageError(): void {
    missingImages.add(this.image());
    this.failed.set(this.image());
  }

  // ---- Detalhes (tudo vem do servidor) ----

  protected markText(stage: ItemStage, obtained: boolean): string {
    return `${stageLabel(stage)}: ${obtained ? 'obtido' : 'falta obter'}`;
  }

  protected attack(stage: ItemStage): string {
    const value = this.info()?.attack.find((a) => a.stage === stage)?.attack;
    return value ? formatPoints(value) : '—';
  }

  protected defense(stage: ItemStage): string {
    const value = this.info()?.defense.find((d) => d.stage === stage)?.defense;
    return value ? formatPoints(value) : '—';
  }

  protected advantages = computed(() => {
    const element = this.info()?.element;
    return (this.store.combat()?.effectiveness ?? [])
      .filter((e) => e.attacker === element && e.multiplier > 1)
      .map((e) => `${elementLook(e.defender).label} (${formatMultiplier(e.multiplier)})`)
      .join(', ');
  });

  /** Onde obter: minas, se dá para focar a produção nele; depósitos, se ele tem raridade; incursões, se sai em alguma rota. */
  protected sources = computed(() => {
    const ore = this.entry().oreType;
    const rarity = this.info()?.rarity;
    const from: string[] = [];
    if (this.store.productions().some((p) => p.focus === ore)) from.push('nas minas');
    if (rarity) from.push(`em depósitos de raridade ${rarity}`);
    const route = this.info()?.incursionRoute;
    if (route) from.push(`em incursões a partir da rota ${route}`);
    return from.length ? `Encontrado ${LIST.format(from)}.` : 'Origem desconhecida.';
  });
}
