import { Component, ElementRef, OnDestroy, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { GameStore, GameTab, formatMineSummary } from '../../services/game.store';
import { ControlIcon, Icon, IconName } from '../../shared/icon';
import { Collection } from './components/collection';
import { DailyPanel } from './components/daily-panel';
import { DepositsPanel } from './components/deposits-panel';
import { EnergyBar } from './components/energy-bar';
import { IncursionsPanel } from './components/incursions-panel';
import { NextMine } from './components/next-mine';
import { Skills } from './components/skills';
import { Inventory } from './components/inventory';
import { MineCard } from './components/mine-card';
import { MissionList } from './components/mission-list';
import { Potions } from './components/potions';
import { Workshop } from './components/workshop';
import { Toast } from './components/toast';
import { VeinsPanel } from './components/veins-panel';

@Component({
  selector: 'app-game',
  imports: [Collection, ControlIcon, DailyPanel, DepositsPanel, EnergyBar, Icon, IncursionsPanel, Inventory, MineCard, MissionList, NextMine, Potions, Skills, Toast, VeinsPanel, Workshop],
  templateUrl: './game.html',
  styleUrl: './game.css',
})
export class Game implements OnInit, OnDestroy {
  protected auth = inject(AuthService);
  protected store = inject(GameStore);
  /** Gaveta do inventário; aberta, o resto da tela fica inerte. */
  protected readonly inventoryOpen = signal(false);
  private inventoryBtn = viewChild<ElementRef<HTMLButtonElement>>('inventoryBtn');
  /** A aba de depósitos só existe depois que o servidor libera `state.deposits` (skill Workshop). */
  protected readonly tabs = computed<{ id: GameTab; label: string; icon: IconName }[]>(() => [
    { id: 'mines', label: 'Minas', icon: 'minecart' },
    ...(this.store.deposits() ? [{ id: 'deposits' as const, label: 'Depósitos', icon: 'chest' as const }] : []),
    ...(this.store.incursions() ? [{ id: 'incursions' as const, label: 'Incursões', icon: 'golem' as const }] : []),
    { id: 'workshop', label: 'Oficina', icon: 'hammer' },
    { id: 'skills', label: 'Habilidades', icon: 'bulb' },
    { id: 'progress', label: 'Progresso', icon: 'trophy' },
  ]);

  /** Pendências de cada aba: um número ou, para carta nova, só um ponto. */
  protected badge(tab: GameTab): { count: number; label: string } | null {
    const s = this.store;
    if (tab === 'skills' && s.skillsBadge() > 0) return { count: s.skillsBadge(), label: `${s.skillsBadge()} ${s.skillsBadge() === 1 ? 'ponto' : 'pontos'} para gastar` };
    if (tab === 'progress' && s.progressBadge() > 0) return { count: s.progressBadge(), label: `${s.progressBadge()} ${s.progressBadge() === 1 ? 'pendente' : 'pendentes'}` };
    if (tab === 'progress' && s.newCards().size > 0) return { count: 0, label: 'Carta nova' };
    if (tab === 'deposits' && s.depositsBadge() > 0) return { count: s.depositsBadge(), label: `${s.depositsBadge()} ${s.depositsBadge() === 1 ? 'pronto' : 'prontos'} para extrair` };
    if (tab === 'incursions' && s.incursionsBadge() > 0) return { count: s.incursionsBadge(), label: 'O golem voltou: colete' };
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

  /** Fecha a gaveta e devolve o foco ao botão (depois que o cabeçalho deixa de ser inerte). */
  protected closeInventory(): void {
    this.inventoryOpen.set(false);
    setTimeout(() => this.inventoryBtn()?.nativeElement.focus());
  }

  protected summary(): string {
    const l = this.store.lastMine();
    return l ? formatMineSummary(l) : '';
  }
}
