import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { GolemsWorld as World } from '../../../models/shards.model';
import { formatOres, GameStore } from '../../../services/game.store';
import { IncursionGolem, currentChamber, isIncursionGolem, timeAgo, worldProgress } from '../../../shared/golem-world';
import { routeLabel } from '../../../shared/incursion-info';
import { IncursionTrack, TrackStop } from './incursion-track';
import { NicknameEdit } from './nickname-edit';

/** Intervalo entre as consultas com a seção na tela. */
const REFRESH_MS = 60_000;

/** Os golens dos outros jogadores: quem está em rota e quem voltou há pouco. */
@Component({
  selector: 'app-golems-world',
  imports: [IncursionTrack, NicknameEdit],
  template: `
    <section data-ui="golems-world">
      <h3 class="sh-attack-head" data-ui="golems-world-title">Golens pelo mundo</h3>
      <div class="sh-card">
        <app-nickname-edit />

        @if (world()) {
          @if (active().length) {
            <h4 class="group" data-ui="golems-world-active-title">Em rota agora</h4>
            <ul data-ui="golems-world-active">
              @for (g of active(); track g.player.publicId) {
                <li [attr.data-ui]="'golems-world-active-' + g.player.publicId">
                  <div class="sh-row"><strong class="name">{{ g.player.name }}</strong><small class="sh-muted level">nível {{ g.player.level }}</small></div>
                  <small class="sh-muted d-block">{{ route(g.incursion) }} · câmara {{ chamber(g.incursion) }} de {{ g.incursion.chamberCount }}</small>
                  <app-incursion-track [progress]="progress(g)" [stops]="stops(g)" [ui]="'golems-world-active-' + g.player.publicId + '-track'" [label]="'Andamento de ' + g.player.name" />
                  <small class="d-block"><span class="sh-muted">Conquistado:</span>&ngsp;{{ g.incursion.chambersCleared.length ? gained(g) : 'nada ainda' }}</small>
                </li>
              }
            </ul>
          } @else {
            <p class="sh-muted empty" data-ui="golems-world-empty">Nenhum outro golem em rota. Envie o seu!</p>
          }

          @if (returned().length) {
            <h4 class="group" data-ui="golems-world-returned-title">Voltaram há pouco</h4>
            <ul data-ui="golems-world-returned">
              @for (g of returned(); track g.player.publicId) {
                <li [attr.data-ui]="'golems-world-returned-' + g.player.publicId">
                  <div class="sh-row"><strong class="name">{{ g.player.name }}</strong><small class="sh-muted level">{{ ago(g) }}</small></div>
                  <small class="sh-muted d-block">
                    Nível {{ g.player.level }} · {{ route(g.incursion) }} ·
                    @if (g.incursion.routeCleared) { <span class="won">rota limpa</span> } @else { venceu {{ g.incursion.chambersCleared.length }} de {{ g.incursion.chamberCount }} câmaras }
                  </small>
                  <small class="d-block"><span class="sh-muted">Trouxe:</span>&ngsp;{{ gained(g) }}</small>
                </li>
              }
            </ul>
          }
        }
      </div>
    </section>
  `,
  styles: `
    .group { margin: 1rem 0 0; font-size: .85rem; font-weight: 700; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { padding: .7rem 0; border-bottom: 1px solid var(--line); }
    li:last-child { border-bottom: 0; padding-bottom: 0; }
    .name { min-width: 0; overflow-wrap: anywhere; }
    .level { flex: none; }
    .won { color: #8ff0bd; }
    .empty { margin: .9rem 0 0; font-size: .85rem; }
  `,
})
export class GolemsWorld implements OnInit {
  private store = inject(GameStore);
  private destroyRef = inject(DestroyRef);
  private loading = false;

  /** `null` até a primeira resposta; uma falha depois disso mantém a última lista. */
  protected world = signal<World | null>(null);
  protected active = computed(() => (this.world()?.active ?? []).filter(isIncursionGolem));
  protected returned = computed(() => (this.world()?.returned ?? []).filter(isIncursionGolem));

  protected route = routeLabel;
  protected chamber = currentChamber;
  protected progress = (g: IncursionGolem): number => worldProgress(g.incursion, this.store.nowMs());
  protected ago = (g: IncursionGolem): string => timeAgo(this.store.nowMs() - Date.parse(g.incursion.returnedAtUtc ?? ''));
  protected stops(g: IncursionGolem): TrackStop[] {
    const { chamberCount, chambersCleared } = g.incursion;
    return Array.from({ length: chamberCount }, (_, i) => ({ number: i + 1, cleared: i < chambersCleared.length, at: ((i + 1) / chamberCount) * 100 }));
  }
  protected gained(g: IncursionGolem): string {
    const total = new Map(g.incursion.chambersCleared.map((c) => [c.oreType, 0]));
    for (const c of g.incursion.chambersCleared) total.set(c.oreType, (total.get(c.oreType) ?? 0) + c.quantity);
    return formatOres([...total].map(([oreType, quantity]) => ({ oreType, quantity })));
  }

  ngOnInit(): void {
    const refresh = () => {
      if (document.visibilityState === 'visible') void this.refresh();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    });
    void this.refresh();
  }

  private async refresh(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    const world = await this.store.golemsWorld();
    this.loading = false;
    if (world) this.world.set(world);
  }
}
