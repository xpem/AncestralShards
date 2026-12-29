import { Component, inject } from '@angular/core';
import { Skill } from '../../../models/shards.model';
import { GameStore } from '../../../services/game.store';
import { ControlIcon, Icon } from '../../../shared/icon';
import { formatPoints, requirementText } from '../../../shared/deposit-info';

/** Só apresentação; os níveis, o máximo e os pré-requisitos vêm da API. */
const SKILL_INFO: Record<string, { label: string; description: string } | undefined> = {
  DoubleDrop: { label: 'Drop duplo', description: 'Chance de render um minério extra ao minerar.' },
  MineSlots: { label: 'Minas', description: 'Cada ponto libera espaço para mais uma mina.' },
  Workshop: { label: 'Oficina', description: 'Nível 1 libera polir gemas; nível 2 libera facetar.' },
  CartCapacity: { label: 'Vagonete', description: 'Libera a ampliação do vagonete, até este nível, em cada mina.' },
  Deposits: { label: 'Depósitos', description: 'Cada nível libera os minérios de uma raridade a mais nas ofertas semanais.' },
  GemAttack: { label: 'Ataque das gemas', description: 'Aumenta o dano das gemas atacantes nos depósitos.' },
  MaxEnergy: { label: 'Energia máxima', description: 'Aumenta a barra de energia. A velocidade de recarga não muda.' },
  Alchemy: { label: 'Alquimia', description: 'Cada nível libera uma poção na Oficina: mineração, exploração e o Elixir Ancestral.' },
  MaxExploreEnergy: { label: 'Exploração máxima', description: 'Aumenta a barra de exploração. A velocidade de recarga não muda.' },
  Incursions: { label: 'Incursões', description: 'Cada nível libera uma rota semanal para o golem.' },
  VeinCapacity: { label: 'Veio Profundo', description: 'Libera a ampliação do veio, até este nível, em cada mina. Veios maiores atraem mais visitantes.' },
  GolemCapacity: { label: 'Carga do golem', description: 'Aumenta quantas gemas o golem leva em uma incursão.' },
};

@Component({
  selector: 'app-skills',
  imports: [ControlIcon, Icon],
  template: `
    @if (store.skills().length > 0) {
      <section class="sh-card sh-plate" id="habilidades" data-ui="skills">
        <div class="sh-row mb-2">
          <h2 class="sh-title mb-0"><app-icon name="bulb" class="me-2" />Habilidades</h2>
          <span class="sh-tag sh-tag-points" data-ui="skills-points">{{ points() }} {{ points() === 1 ? 'ponto' : 'pontos' }}</span>
        </div>
        @for (sk of store.skills(); track sk.type) {
          <article class="sh-skill" [attr.data-ui]="'skill-' + sk.type">
            <div class="sh-skill-main">
              <div class="sh-skill-name">
                {{ info[sk.type]?.label ?? sk.type }}
                <span class="sh-skill-level">{{ sk.level }}/{{ sk.maxLevel }}</span>
                @if (locked(sk)) {
                  <span class="ms-1" title="Bloqueada" [attr.data-ui]="'skill-' + sk.type + '-lock'"><app-icon name="lock" [size]="16" /></span>
                }
              </div>
              <div class="sh-segs" aria-hidden="true">
                @for (i of segments(sk.maxLevel); track i) {
                  <span class="sh-seg" [class.on]="i < sk.level"></span>
                }
              </div>
              @if (info[sk.type]?.description; as desc) {
                <p class="sh-muted mb-0">{{ desc }}</p>
              }
              @if (effect(sk); as now) {
                <small class="sh-adv d-block" [attr.data-ui]="'skill-' + sk.type + '-effect'">{{ now }}</small>
              }
              @if (reason(sk); as why) {
                <small class="sh-short d-block" [attr.data-ui]="'skill-' + sk.type + '-requirement'">{{ why }}</small>
              }
            </div>
            <button type="button" class="sh-btn sh-btn-square" [attr.aria-label]="locked(sk) ? 'Habilidade bloqueada' : 'Evoluir habilidade'"
                    [attr.data-ui]="'skill-' + sk.type + '-upgrade-btn'" [disabled]="points() < 1 || sk.level >= sk.maxLevel || locked(sk) || store.busy()"
                    (click)="store.distributeSkill(sk.type)">
              @if (locked(sk)) { <app-icon name="lock" [size]="16" /> } @else { <app-control-icon name="plus" /> }
            </button>
          </article>
        }
      </section>
    }
  `,
})
export class Skills {
  protected store = inject(GameStore);
  protected info = SKILL_INFO;
  protected segments = (n: number) => Array.from({ length: n }, (_, i) => i);
  protected points = () => this.store.player()?.skillPoints ?? 0;

  /** Pré-requisito do próximo nível ainda não atendido (o servidor responderia `SkillLocked`). */
  protected locked = (sk: Skill): boolean => sk.level < sk.maxLevel && sk.nextRequirement?.met === false;

  /** Efeito atual e por nível, quando o servidor informa o número. */
  protected effect(sk: Skill): string | null {
    const player = this.store.player();
    if (sk.pointsPerLevel && player && (sk.type === 'MaxEnergy' || sk.type === 'MaxExploreEnergy')) {
      const cap = sk.type === 'MaxEnergy' ? player.maxEnergy : player.exploreMaxEnergy;
      return `Agora ${cap} · +${sk.pointsPerLevel} por nível`;
    }
    const capacity = this.store.incursions()?.capacity;
    if (sk.type === 'GolemCapacity' && capacity) return `Agora ${capacity} gemas`;
    const perLevel = this.store.combat()?.gemAttackBonusPerLevel ?? 0;
    if (sk.type !== 'GemAttack' || perLevel <= 0) return null;
    return `Agora +${formatPoints(this.store.gemAttackBonus() * 100)}% · +${formatPoints(perLevel * 100)}% por nível`;
  }

  /** Motivo do cadeado, ou o que o próximo nível exige quando já está liberado. */
  protected reason(sk: Skill): string | null {
    const req = sk.nextRequirement;
    if (!req || sk.level >= sk.maxLevel) return null;
    const need = requirementText(req);
    if (!need) return null;
    return req.met ? null : `Nível ${sk.level + 1} exige ${need}.`;
  }
}
