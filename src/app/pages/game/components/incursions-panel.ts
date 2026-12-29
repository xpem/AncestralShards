import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { GameStore } from '../../../services/game.store';
import { formatDuration } from '../../../shared/format';
import { Icon } from '../../../shared/icon';
import { isChamberCleared, routeLabel } from '../../../shared/incursion-info';
import { GolemsWorld } from './golems-world';
import { IncursionCard } from './incursion-card';
import { IncursionSupply } from './incursion-supply';

/** Aba de incursões: onde o golem está, as rotas da semana e a tela de carga. */
@Component({
  selector: 'app-incursions-panel',
  imports: [GolemsWorld, Icon, IncursionCard, IncursionSupply],
  template: `
    @if (store.incursions(); as s) {
      @if (supplying(); as inc) {
        <app-incursion-supply [incursion]="inc" (closed)="supplyingId.set(null)" />
      } @else {
        <section class="sh-card sh-plate" data-ui="incursions-panel">
          <div class="sh-row">
            <h2 class="sh-title mb-0"><app-icon name="golem" class="me-2" />Incursões</h2>
            <span class="sh-muted" title="Tempo até as rotas mudarem" data-ui="incursions-countdown">
              <app-icon name="hourglass" [size]="16" /> {{ countdown() }}
            </span>
          </div>
          <div class="golem" [class.away]="golem().away" data-ui="incursions-golem">
            <app-icon name="golem" [size]="64" />
            <div>
              <strong data-ui="incursions-golem-status">{{ golem().title }}</strong>
              <small class="sh-muted d-block">{{ golem().text }}</small>
              <small class="sh-muted d-block" data-ui="incursions-capacity">Carrega até {{ s.capacity }} gemas.</small>
            </div>
          </div>
        </section>

        <h3 class="sh-attack-head" data-ui="incursions-routes-title">Rotas da semana</h3>
        <div class="sh-grid sh-mines" data-ui="incursions-routes">
          @for (inc of routes(); track inc.id) {
            <app-incursion-card [incursion]="inc" (supply)="open($event)" />
          }
        </div>

        <!-- Servidor antigo não manda a identidade pública: sem a rota, a seção não aparece. -->
        @if (store.player()?.publicId) {
          <app-golems-world />
        }
      }
    }
  `,
  styles: `
    .golem { display: flex; align-items: center; gap: .9rem; margin-top: .9rem; }
    .golem app-icon { margin-block: 0; }
    .golem.away app-icon { opacity: .4; filter: saturate(.4); }
  `,
})
export class IncursionsPanel implements OnInit {
  protected store = inject(GameStore);
  protected supplyingId = signal<number | null>(null);

  /** A tela de carga só fica aberta enquanto o servidor aceita o envio (fecha sozinha quando o golem parte). */
  protected supplying = computed(() => {
    const id = this.supplyingId();
    const inc = this.store.incursions()?.items.find((i) => i.id === id);
    return inc?.canSend ? inc : null;
  });

  /** A rota que está com o golem vem primeiro. */
  protected routes = computed(() => {
    const s = this.store.incursions();
    const items = (s?.items ?? []).filter((i) => i.status !== 'Expired');
    return items.sort((a, b) => Number(b.id === s?.activeId) - Number(a.id === s?.activeId) || a.route - b.route);
  });

  protected countdown = computed(() => {
    const s = this.store.incursions();
    return s ? formatDuration(Date.parse(s.resetsAtUtc) - this.store.nowMs()) : '';
  });

  protected golem = computed(() => {
    const s = this.store.incursions();
    const active = s?.items.find((i) => i.id === s.activeId);
    if (!active) return { away: false, title: 'O golem está livre', text: 'Abasteça-o com quartzo e gemas lapidadas e envie-o em uma rota.' };
    if (active.status === 'Finished') return { away: false, title: 'O golem voltou!', text: `Colete o que ele trouxe da ${routeLabel(active)}.` };
    const now = this.store.nowMs();
    const next = active.chambers.find((c) => !isChamberCleared(c, now));
    const left = formatDuration(Date.parse(active.endsAtUtc ?? '') - now);
    return { away: true, title: `Em incursão: ${routeLabel(active)}`, text: `${next?.endsAtUtc ? `Na câmara ${next.number} de ${active.chambers.length}. ` : ''}Volta em ${left}.` };
  });

  protected open(id: number): void {
    this.supplyingId.set(id);
    setTimeout(() => window.scrollTo({ top: 0 }));
  }

  ngOnInit(): void {
    void this.store.loadFullInventory();
  }
}
