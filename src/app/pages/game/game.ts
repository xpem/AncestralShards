import { Component, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { GameStore, GameTab, formatMineSummary } from '../../services/game.store';
import { Collection } from './components/collection';
import { DailyPanel } from './components/daily-panel';
import { DepositsPanel } from './components/deposits-panel';
import { EnergyBar } from './components/energy-bar';
import { NextMine } from './components/next-mine';
import { Skills } from './components/skills';
import { Inventory } from './components/inventory';
import { MineCard } from './components/mine-card';
import { MissionList } from './components/mission-list';
import { Workshop } from './components/workshop';
import { Toast } from './components/toast';

@Component({
  selector: 'app-game',
  imports: [Collection, DailyPanel, DepositsPanel, EnergyBar, Inventory, MineCard, MissionList, NextMine, Skills, Toast, Workshop],
  templateUrl: './game.html',
  styleUrl: './game.css',
})
export class Game implements OnInit, OnDestroy {
  protected auth = inject(AuthService);
  protected store = inject(GameStore);
  /** A aba de depósitos só existe depois que o servidor libera `state.deposits` (skill Workshop). */
  protected readonly tabs = computed<{ id: GameTab; label: string; icon: string }[]>(() => [
    { id: 'mines', label: 'Minas', icon: 'bi-minecart-loaded' },
    ...(this.store.deposits() ? [{ id: 'deposits' as const, label: 'Depósitos', icon: 'bi-box-seam' }] : []),
    { id: 'workshop', label: 'Oficina', icon: 'bi-gem' },
    { id: 'skills', label: 'Habilidades', icon: 'bi-lightbulb' },
    { id: 'progress', label: 'Progresso', icon: 'bi-trophy' },
  ]);

  /** Pendências de cada aba: um número ou, para carta nova, só um ponto. */
  protected badge(tab: GameTab): { count: number; label: string } | null {
    const s = this.store;
    if (tab === 'skills' && s.skillsBadge() > 0) return { count: s.skillsBadge(), label: `${s.skillsBadge()} ${s.skillsBadge() === 1 ? 'ponto' : 'pontos'} para gastar` };
    if (tab === 'progress' && s.progressBadge() > 0) return { count: s.progressBadge(), label: `${s.progressBadge()} ${s.progressBadge() === 1 ? 'pendente' : 'pendentes'}` };
    if (tab === 'progress' && s.newCards().size > 0) return { count: 0, label: 'Carta nova' };
    if (tab === 'deposits' && s.depositsBadge() > 0) return { count: s.depositsBadge(), label: `${s.depositsBadge()} ${s.depositsBadge() === 1 ? 'pronto' : 'prontos'} para extrair` };
    return null;
  }

  protected xpPercent(): number {
    const p = this.store.player();
    if (!p) return 0;
    const total = p.experience + p.experienceToNextLevel;
    return total > 0 ? (p.experience / total) * 100 : 0;
  }

  ngOnInit(): void {
    this.store.start();
  }

  ngOnDestroy(): void {
    this.store.stop();
  }

  protected summary(): string {
    const l = this.store.lastMine();
    return l ? formatMineSummary(l) : '';
  }
}
