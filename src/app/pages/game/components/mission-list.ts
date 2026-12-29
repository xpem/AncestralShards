import { Component, inject } from '@angular/core';
import { Mission, MissionReward, MissionType, SkillType } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { Icon } from '../../../shared/icon';
import { requirementText } from '../../../shared/deposit-info';
import { oreLabel } from '../../../shared/ore-info';

const SKILL_POINT_MISSIONS: MissionType[] = [
  'CartTraining', 'DoubleDropTraining', 'OpenWorkshop', 'OpenDeposits', 'DoubleLuck',
  'MaxEnergyTraining', 'GemAttackTraining', 'MaxExploreTraining', 'AlchemyTraining',
  'IncursionTraining', 'GolemCapacityTraining', 'VeinTraining',
];
/** Missões que pedem um ponto numa skill com pré-requisito (o requisito vem de `skills[].nextRequirement`). */
const GATED_SKILL: Partial<Record<MissionType, SkillType>> = {
  OpenWorkshop: 'Workshop', OpenDeposits: 'Deposits',
  MaxEnergyTraining: 'MaxEnergy', GemAttackTraining: 'GemAttack', MaxExploreTraining: 'MaxExploreEnergy',
  AlchemyTraining: 'Alchemy', IncursionTraining: 'Incursions', GolemCapacityTraining: 'GolemCapacity',
  VeinTraining: 'VeinCapacity',
};
/** Missões que se cumprem na aba de depósitos. */
const DEPOSIT_MISSIONS: MissionType[] = ['FirstAttack', 'VaultOpened', 'Extractor', 'DepositDepleted'];
/** Missões que se cumprem na aba de incursões. */
const INCURSION_MISSIONS: MissionType[] = ['FirstIncursion', 'RouteCleared'];

@Component({
  selector: 'app-mission-list',
  imports: [Icon],
  template: `
    @if (store.missions().length > 0) {
      <section class="sh-card sh-plate" data-ui="mission-list">
        <h2 class="sh-title"><app-icon name="trophy" class="me-2" />Missões</h2>
        @for (m of store.missions(); track m.type) {
          <article class="sh-quest" [attr.data-ui]="'mission-' + m.type" [class.done]="m.status === 'Completed'">
            <div class="sh-row">
              <h3 class="sh-quest-title">{{ m.name }}</h3>
              @if (m.status === 'Completed') {
                <span class="sh-tag ok">Concluída</span>
              } @else {
                <span class="sh-muted">{{ m.progress }}/{{ m.goal }}</span>
              }
            </div>
            <p class="sh-quest-desc">{{ m.description }}</p>
            <div class="sh-bar thin">
              <div class="sh-bar-fill mission" [style.width.%]="percent(m)"></div>
            </div>
            @if (gate(m); as why) {
              <small class="sh-short d-block" [attr.data-ui]="'mission-' + m.type + '-requirement'"><app-icon name="lock" [size]="16" /> {{ why }}</small>
            } @else if (needsSkillPoint(m)) {
              <small class="sh-muted d-block">Suba de nível para ganhar um ponto de habilidade</small>
            }
            @if (goesToDeposits(m)) {
              <button type="button" class="sh-link d-block mb-1" [attr.data-ui]="'mission-' + m.type + '-deposits-link'" (click)="store.tab.set('deposits')">Ir aos depósitos</button>
            }
            @if (goesToIncursions(m)) {
              <button type="button" class="sh-link d-block mb-1" [attr.data-ui]="'mission-' + m.type + '-incursions-link'" (click)="store.tab.set('incursions')">Ir às incursões</button>
            }
            <small class="sh-reward"><app-icon name="star" [size]="16" /> Recompensa: {{ reward(m.reward) }}</small>
            @if (m.status === 'Completed') {
              <button type="button" class="sh-btn sh-btn-alt sh-btn-block" [attr.data-ui]="'mission-' + m.type + '-claim-btn'" [disabled]="store.busy()" (click)="store.claimMission(m.type)">
                <app-icon name="gift" [size]="16" /> Resgatar
              </button>
            }
          </article>
        }
      </section>
    }
  `,
})
export class MissionList {
  protected store = inject(GameStore);

  protected percent(m: Mission): number {
    return m.goal > 0 ? Math.min(100, (m.progress / m.goal) * 100) : 0;
  }

  /** Missões que exigem gastar um ponto de habilidade. */
  protected needsSkillPoint(m: Mission): boolean {
    return m.status === 'Active' && SKILL_POINT_MISSIONS.includes(m.type) && this.store.player()?.skillPoints === 0;
  }

  /** Pré-requisito ainda não atendido da skill que a missão pede (nível do jogador ou outra skill). */
  protected gate(m: Mission): string | null {
    const type = GATED_SKILL[m.type];
    if (m.status !== 'Active' || !type) return null;
    const req = this.store.skill(type)?.nextRequirement;
    if (!req || req.met) return null;
    return `Exige ${requirementText(req)}.`;
  }

  protected goesToDeposits(m: Mission): boolean {
    return m.status === 'Active' && DEPOSIT_MISSIONS.includes(m.type) && !!this.store.deposits();
  }

  protected goesToIncursions(m: Mission): boolean {
    return m.status === 'Active' && INCURSION_MISSIONS.includes(m.type) && !!this.store.incursions();
  }

  protected reward(r: MissionReward): string {
    const parts: string[] = [];
    if (r.xp > 0) parts.push(`${r.xp} XP`);
    for (const o of r.ores) parts.push(`${o.quantity} ${oreLabel(o.oreType)}`);
    return parts.length ? parts.join(' + ') : 'título (em breve)';
  }
}
