import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AttackRequest, AttackResult, BrewResult, ClaimMissionResult, CollectCartResult, CollectionClaimResult, CollectionEntry, Combat, CraftedStage, CraftResult, DailyClaimResult, DailyMission, DailyMissionType, DailyState,
  DepositsState, Element, GemType, InventoryItem, ItemStage, WorkshopRecipe, DistributeSkillResult, MineCartUpgrade, MineDepositResult, MineState, Mission, MissionType,
  NextMine, MineSlots, OreAmount, OreInfo, OreType, Player, Potion, PotionsState, PotionType, UsePotionResult, ProductionOption, RenameMineResult, RotateDepositResult, SetProductionResult, ShardsState, Skill, SkillType, UnlockMineResult,
  UpgradeCartResult, CollectIncursionResult, IncursionsState, RecallIncursionResult, SendIncursionRequest, SendIncursionResult, SuggestIncursionResult,
  GolemsWorld, SetNicknameResult,
  AvailableVein, MineVeinResult, MineVeinUpgrade, OccupyVeinResult, SetVeinFeeResult, UpgradeVeinResult, Vein, Veins, VeinSort,
} from '../models/shards.model';
import { AuthService } from './auth.service';
import { ShardsApi } from './shards-api';
import { canClaimStage, cardKey, obtainedKeys } from '../shared/collection';
import { mineLabel } from '../shared/mine-name';
import { veinLabel } from '../shared/vein-info';
import { oreLabel, rewardText, stageLabel } from '../shared/ore-info';
import { potionLabel } from '../shared/potion-info';
export { stageLabel };
import { describeError, messageForCode } from './shards-errors';

/** Limite de `times` por requisição (contrato, seção 8). */
export const MAX_TIMES = 100;

/** Pausa entre as requisições de mineração por clique: ~20 a cada 10 s, abaixo do limite de 30. */
const MINE_FLUSH_MS = 500;
const RETRY_429_MS = 2500;
/** Espera entre as consultas quando o golem já deveria ter voltado e o servidor ainda não confirmou. */
const GOLEM_RETRY_MS = 15_000;
/** Destinos da fila de mineração que não são uma mina do jogador (as dele usam o próprio número, a partir de 1). */
const VEIN_KEY = 0;
const ABANDONED_KEY = -1;

export interface MineView extends MineState {
  /** Instante (relógio do servidor, ms) em que `cartAmount` valia. */
  asOfMs: number;
}

export type GameTab = 'mines' | 'deposits' | 'incursions' | 'workshop' | 'skills' | 'progress';

export interface Notice {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

/** Resumo do último lote de mineração, para a tela mostrar o que acabou de acontecer. */
export interface MineSummary {
  id: number;
  drops: OreAmount[];
  doubleDrops: number;
  xpGained: number;
  levelUp: boolean;
  times: number;
  /** Os `drops` foram para o vagonete (a coleta os passa ao inventário). */
  toCart: boolean;
  /** O veio acabou neste lote e a vaga foi liberada. */
  veinDepleted?: boolean;
  /** O que foi para o dono da mina; já fora de `drops`. */
  fee?: OreAmount[];
}

export interface EnergyLive {
  energy: number;
  /** Quando chega o próximo ponto (ms, relógio do servidor); `null` com a energia cheia. */
  nextAtMs: number | null;
}

@Injectable({ providedIn: 'root' })
export class GameStore {
  private api = inject(ShardsApi);
  private auth = inject(AuthService);

  // ---- Relógio ----
  private readonly tick = signal(Date.now());
  private readonly offsetMs = signal(0);
  /** Agora, no relógio do servidor (corrige um relógio de dispositivo errado). */
  readonly nowMs = computed(() => this.tick() + this.offsetMs());

  // ---- Estado vindo da API ----
  readonly loaded = signal(false);
  readonly player = signal<Player | null>(null);
  readonly skills = signal<Skill[]>([]);
  readonly inventory = signal<OreAmount[]>([]);
  readonly mines = signal<MineView[]>([]);
  readonly missions = signal<Mission[]>([]);
  /** Missões do dia; `null` até resgatar a Missão 1. */
  readonly daily = signal<DailyState | null>(null);
  readonly nextMine = signal<NextMine | null>(null);
  readonly productions = signal<ProductionOption[]>([]);
  readonly mineSlots = signal<MineSlots | null>(null);
  readonly cartUpgrades = signal<MineCartUpgrade[]>([]);
  readonly workshop = signal<WorkshopRecipe[]>([]);
  /** Poções: receitas, estoque e usos de hoje; `null` = servidor antigo, sem poções (esconde o seletor da aba Oficina). */
  readonly potions = signal<PotionsState | null>(null);
  /** Catálogo de minérios (elemento, ataque e defesa por estágio). Vem do servidor. */
  readonly ores = signal<OreInfo[]>([]);
  /** Coleção de minérios; `null` = servidor antigo, sem ela (esconde o seletor da aba Progresso). */
  readonly collection = signal<CollectionEntry[] | null>(null);
  readonly combat = signal<Combat | null>(null);
  /** Depósitos da semana; `null` enquanto a skill Workshop está no nível 0 (esconde a seção inteira). */
  readonly deposits = signal<DepositsState | null>(null);
  /** Rotas do golem; `null` enquanto a skill Incursions está no nível 0 (esconde a aba). */
  readonly incursions = signal<IncursionsState | null>(null);
  /** O servidor tem veios: a energia é gasta neles, e não nas próprias minas. `false` = servidor antigo. */
  readonly hasVeins = signal(false);
  /** A mina de outro jogador que ele ocupa. */
  readonly currentVein = signal<Vein | null>(null);
  /** Minas para ocupar; `null` até a primeira resposta (uma falha depois disso mantém a última lista). */
  readonly veins = signal<Veins | null>(null);
  readonly veinsFailed = signal(false);
  readonly veinFilter = signal<OreType | null>(null);
  /** `null` = a ordem do servidor, do veio mais cheio para o mais vazio. */
  readonly veinSort = signal<VeinSort | null>(null);
  /** Teto da taxa que o dono pode cobrar; `null` = servidor antigo, sem taxa nem ampliação do veio. */
  readonly maxVeinFee = signal<number | null>(null);
  readonly veinUpgrades = signal<MineVeinUpgrade[]>([]);
  /** Inventário completo (todos os estágios); só muda com o craft, então vem de `GET /inventory`. */
  readonly fullInventory = signal<InventoryItem[]>([]);
  /** Último ataque feito, enquanto o resultado está na tela. */
  readonly attackResult = signal<AttackResult | null>(null);

  // ---- Navegação ----
  readonly tab = signal<GameTab>('mines');
  /** Seção aberta na aba Progresso. */
  readonly progressView = signal<'missions' | 'collection'>('missions');

  /** Seção aberta na aba Oficina. */
  readonly workshopView = signal<'gems' | 'potions'>('gems');

  /** Abre a Oficina na seção de gemas (lapidação). */
  goToGems(): void {
    this.workshopView.set('gems');
    this.tab.set('workshop');
  }

  /** Abre a aba de habilidades, no topo. */
  goToSkills(): void {
    this.tab.set('skills');
    setTimeout(() => window.scrollTo({ top: 0 }));
  }

  /** Pontos de habilidade ainda não gastos. */
  readonly skillsBadge = computed(() => this.player()?.skillPoints ?? 0);

  /** Missões e diárias para resgatar e o baú do dia pronto. */
  readonly missionsBadge = computed(() => {
    const d = this.daily();
    return (
      this.missions().filter((m) => m.status === 'Completed').length +
      (d ? d.missions.filter((m) => m.status === 'Completed').length + (d.chest.canClaim ? 1 : 0) : 0)
    );
  });

  /** Acabamentos obtidos com a recompensa por resgatar. */
  readonly cardRewards = computed(() => (this.collection() ?? []).flatMap((c) => c.stages).filter(canClaimStage).length);
  /** Tudo o que há para resgatar na aba Progresso. */
  readonly progressBadge = computed(() => this.missionsBadge() + this.cardRewards());

  /** Minérios com carta nova ou melhorada que o usuário ainda não abriu. */
  readonly newCards = computed<ReadonlySet<OreType>>(() => {
    const fresh = (this.collection() ?? []).filter((c) => c.stages.some((s) => s.obtained && !s.seen));
    return new Set(fresh.map((c) => c.oreType));
  });

  /** Depósitos abertos com a defesa derrubada e estoque: prontos para extrair. */
  readonly depositsBadge = computed(() => this.deposits()?.items.filter((d) => d.canMine).length ?? 0);

  /** O golem voltou e espera a coleta. */
  readonly incursionsBadge = computed(() => this.incursions()?.items.filter((i) => i.status === 'Finished').length ?? 0);

  /** Há uma lapidação em andamento (bloqueia só os botões da Oficina; as ações já são serializadas pela fila). */
  readonly crafting = signal(false);

  // ---- Feedback ----
  readonly notice = signal<Notice | null>(null);
  readonly lastMine = signal<MineSummary | null>(null);
  private readonly queued = signal(0);

  // ---- Mineração em lote ----
  private readonly pending = signal<Record<number, number>>({});
  private readonly inFlight = signal(0);
  /** Minerações em voo por mina (o vagonete só reflete o resultado quando a resposta chega). */
  private readonly flying = signal<Record<number, number>>({});
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  // ---- Controle interno ----
  private chain: Promise<unknown> = Promise.resolve();
  private seq = 0;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  /** Dia das diárias e semana dos depósitos já recarregados na virada (evita repetir o `load()` a cada segundo). */
  private rolloverDay: string | null = null;
  private rolloverWeek: string | null = null;
  /** Último passo de regeneração de defesa já recarregado (ms). */
  private regenSeen = 0;
  /** Fim de vaga já recarregado (evita repetir a consulta a cada segundo). */
  private veinExpirySeen: string | null = null;
  /** Só a última consulta de veios vale: trocar o filtro descarta a anterior. */
  private veinsSeq = 0;
  /** Quando consultar de novo a volta do golem (ms, relógio do servidor). */
  private golemCheckAt = 0;
  /** Dono da coleção em memória: a store sobrevive ao logout, e a de outra conta não serve de comparação. */
  private cardsUser: string | null = null;
  /** Cartas novas do último `state`, à espera do fim da ação para entrar no aviso. */
  private unlockedCards: string[] = [];
  private onVisibility = () => {
    if (document.visibilityState === 'visible') void this.load();
  };

  /** Há ação na fila, minerações aguardando envio ou requisição em andamento. */
  readonly busy = computed(() => this.queued() > 0 || this.inFlight() > 0 || Object.keys(this.pending()).length > 0);

  // ---- Derivados ao vivo ----
  readonly energyLive = computed<EnergyLive | null>(() => {
    const p = this.player();
    return p ? regenerate(p.energy, p.maxEnergy, p.secondsPerEnergy, p.nextEnergyAtUtc, this.nowMs()) : null;
  });

  /** Energia de exploração ao vivo (mesma regra da energia normal). */
  readonly exploreLive = computed<EnergyLive | null>(() => {
    const p = this.player();
    return p ? regenerate(p.exploreEnergy, p.exploreMaxEnergy, p.exploreSecondsPerEnergy, p.nextExploreEnergyAtUtc, this.nowMs()) : null;
  });

  /** Energia livre para novas minerações (desconta o que já está na fila ou em voo). */
  readonly availableEnergy = computed(() => {
    const live = this.energyLive();
    if (!live) return 0;
    const queued = Object.values(this.pending()).reduce((a, b) => a + b, 0);
    return Math.max(0, live.energy - queued - this.inFlight());
  });

  readonly inventoryMap = computed(() => {
    const map = new Map<OreType, number>();
    for (const item of this.inventory()) map.set(item.oreType, item.quantity);
    return map;
  });

  /** Quanto da poção se perderia agora em cada barra por passar do teto (já desconta as minerações na fila). */
  potionWaste(potion: Potion): { energy: number; explore: number } {
    const p = this.player();
    if (!p) return { energy: 0, explore: 0 };
    const room = p.maxEnergy - this.availableEnergy();
    const exploreRoom = p.exploreMaxEnergy - (this.exploreLive()?.energy ?? p.exploreEnergy);
    return { energy: Math.max(0, potion.energy - room), explore: Math.max(0, potion.exploreEnergy - exploreRoom) };
  }

  quantityOf(ore: OreType): number {
    return this.inventoryMap().get(ore) ?? 0;
  }

  readonly oreMap = computed(() => new Map(this.ores().map((o) => [o.oreType, o] as const)));

  /** A skill pelo tipo (`undefined` se o servidor ainda não a lista). */
  skill(type: SkillType): Skill | undefined {
    return this.skills().find((s) => s.type === type);
  }

  /** Quantas gemas de um estágio o jogador tem (inventário completo, por estágio). */
  gemQuantity(ore: OreType, stage: ItemStage): number {
    return this.fullInventory().find((i) => i.oreType === ore && i.stage === stage)?.quantity ?? 0;
  }

  /** Multiplicador do ataque do elemento `attacker` contra a defesa do `defender` (par ausente vale 1). Só informativo: o servidor calcula o dano. */
  elementMultiplier(attacker: Element, defender: Element): number {
    return this.combat()?.effectiveness.find((e) => e.attacker === attacker && e.defender === defender)?.multiplier ?? 1;
  }

  /** Aumento do dano das gemas atacantes pela skill GemAttack (0,2 = +20%). Só informativo: o servidor calcula o dano. */
  readonly gemAttackBonus = computed(() => (this.skill('GemAttack')?.level ?? 0) * (this.combat()?.gemAttackBonusPerLevel ?? 0));

  /** Minério estimado no vagonete agora (o servidor arredonda para baixo: mostre "≈"). */
  cartNow(mine: MineView): number {
    const grown = ((this.nowMs() - mine.asOfMs) / 60000) * mine.oresPerMinute;
    // O drop em dobro pode passar da capacidade; nunca esconda o que o servidor já informou.
    const ceiling = Math.max(mine.cartCapacity, mine.cartAmount);
    return Math.min(ceiling, Math.max(0, Math.floor(mine.cartAmount + grown)));
  }

  /** Quantas minerações ainda cabem no vagonete (desconta as que já estão na fila ou em voo para esta mina). */
  cartSpace(mine: MineView): number {
    const reserved = (this.pending()[mine.mineNumber] ?? 0) + (this.flying()[mine.mineNumber] ?? 0);
    return Math.max(0, mine.cartCapacity - this.cartNow(mine) - reserved);
  }

  // ---- Ciclo de vida ----
  start(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      this.tick.set(Date.now());
      this.checkRollovers();
    }, 1000);
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.load();
  }

  stop(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  /** Na virada do dia (diárias) ou da semana (ofertas de depósito) o servidor só cria o novo no `GET /state`: reconsulta uma vez. */
  private checkRollovers(): void {
    const now = this.nowMs();
    const d = this.daily();
    const w = this.deposits();
    const dayDue = !!d && this.rolloverDay !== d.day && now >= Date.parse(d.resetsAtUtc);
    const weekDue = !!w && this.rolloverWeek !== w.weekStart && now >= Date.parse(w.resetsAtUtc);
    if (dayDue) this.rolloverDay = d.day;
    if (weekDue) this.rolloverWeek = w.weekStart;
    // A defesa que volta bloqueia a extração: reconsulta quando o passo chega.
    const regen = Math.max(0, ...(w?.items ?? []).map((x) => Date.parse(x.nextDefenseRegenAtUtc ?? '')).filter((at) => at <= now));
    const regenDue = regen > this.regenSeen;
    if (regenDue) this.regenSeen = regen;
    // O golem chegou: o servidor é quem o passa para "à espera da coleta".
    const golemDue = now >= this.golemCheckAt && !!this.incursions()?.items.some((i) => i.status === 'Running' && !!i.endsAtUtc && now >= Date.parse(i.endsAtUtc));
    if (golemDue) this.golemCheckAt = now + GOLEM_RETRY_MS;
    // A vaga na mina venceu: o servidor já a considera livre.
    const vein = this.currentVein();
    const veinDue = !!vein && this.veinExpirySeen !== vein.expiresAtUtc && now >= Date.parse(vein.expiresAtUtc);
    if (veinDue) this.veinExpirySeen = vein.expiresAtUtc;
    if (dayDue || weekDue || regenDue || golemDue || veinDue) void this.load();
  }

  /** Recarrega o `GET /Shards/state` (na fila, para não correr com ações em andamento). */
  load(): Promise<void> {
    return this.enqueue(async () => {
      try {
        await this.fetchState();
      } catch (e) {
        this.fail(e);
      }
    });
  }

  // ---- Mineração ----

  /** Pede `times` minerações. Os cliques se juntam e saem num único POST. Devolve quantas foram aceitas. */
  mine(mineNumber: number, times = 1): number {
    const mine = this.mines().find((m) => m.mineNumber === mineNumber);
    if (!mine) return 0;
    // O que se minera vai para o vagonete: só cabe o que tem espaço (coletar libera).
    const space = this.cartSpace(mine);
    const accepted = Math.min(times, this.availableEnergy(), space);
    if (accepted <= 0) {
      this.notify('error', space <= 0 ? messageForCode('CartFull') : 'Energia insuficiente.');
      return 0;
    }
    this.pending.update((p) => ({ ...p, [mineNumber]: (p[mineNumber] ?? 0) + accepted }));
    // Lote grande sai já; clique avulso espera um instante para se juntar aos próximos.
    this.scheduleFlush(times > 1 ? 0 : MINE_FLUSH_MS);
    return accepted;
  }

  /** Quantas minerações ainda cabem no veio ocupado (desconta a fila). */
  readonly veinLeft = computed(() => Math.max(0, (this.currentVein()?.remaining ?? 0) - (this.pending()[VEIN_KEY] ?? 0) - (this.flying()[VEIN_KEY] ?? 0)));

  /** Pede `times` minerações no veio ocupado. Devolve quantas foram aceitas. */
  mineVein(times: number): number {
    return this.currentVein() ? this.mineAt(VEIN_KEY, Math.min(times, this.veinLeft())) : 0;
  }

  /** Pede `times` minerações na mina abandonada, que só existe quando não há outra para ocupar. */
  mineAbandoned(times: number): number {
    return this.mineAt(ABANDONED_KEY, times);
  }

  private mineAt(key: number, times: number): number {
    const accepted = Math.min(times, this.availableEnergy());
    if (accepted <= 0) {
      if (times > 0) this.notify('error', messageForCode('NotEnoughEnergy'));
      return 0;
    }
    this.pending.update((p) => ({ ...p, [key]: (p[key] ?? 0) + accepted }));
    this.scheduleFlush(0);
    return accepted;
  }

  private scheduleFlush(delay: number): void {
    if (this.flushTimer) {
      if (delay > 0) return;
      clearTimeout(this.flushTimer);
    }
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.enqueue(() => this.flushPending());
    }, delay);
  }

  private async flushPending(): Promise<void> {
    const rest = { ...this.pending() };
    const total = Object.values(rest).reduce((a, b) => a + b, 0);
    if (total === 0) return;
    this.pending.set({});
    this.inFlight.set(total);
    this.flying.set(rest);

    const summary: MineSummary = { id: ++this.seq, drops: [], doubleDrops: 0, xpGained: 0, levelUp: false, times: 0, toCart: false };
    let failure: unknown = null;
    let completed: string | null = null;
    let newOre = false;
    const usedVein = Object.keys(rest).some((k) => Number(k) <= VEIN_KEY);

    outer: for (const key of Object.keys(rest)) {
      const mineNumber = Number(key);
      while (rest[mineNumber] > 0) {
        const times = Math.min(rest[mineNumber], MAX_TIMES);
        try {
          if (mineNumber <= VEIN_KEY) {
            const res = await this.withRetry(() => firstValueFrom(mineNumber === VEIN_KEY ? this.api.mineVein(times) : this.api.mineAbandoned(times)));
            completed = this.applyVeinMining(res, summary) ?? completed;
            newOre ||= res.drops.some((d) => this.isNewCard(d.oreType));
            // Com o veio esgotado, o que sobrou da fila não é enviado: a energia continua com o jogador.
            const done = res.depleted ? rest[mineNumber] : times;
            rest[mineNumber] -= done;
            this.flying.update((f) => ({ ...f, [mineNumber]: rest[mineNumber] }));
            this.inFlight.update((n) => n - done);
            continue;
          }
          const res = await this.withRetry(() => firstValueFrom(this.api.mine(mineNumber, times)));
          this.player.set(res.player);
          if (res.cart) {
            // Os minérios foram para o vagonete; o inventário só muda na coleta.
            this.applyCart(res.cart);
            summary.toCart = true;
          } else {
            this.addToInventory(res.drops);
          }
          completed = this.mergeBoth(res.missions, res.dailyMissions) ?? completed;
          summary.drops = sumOres(summary.drops, res.drops);
          summary.doubleDrops += res.doubleDrops;
          summary.xpGained += res.xpGained;
          summary.levelUp ||= res.levelUp;
          summary.times += times;
          rest[mineNumber] -= times;
          this.flying.update((f) => ({ ...f, [mineNumber]: rest[mineNumber] }));
          this.inFlight.update((n) => n - times);
        } catch (e) {
          failure = e;
          break outer;
        }
      }
    }

    this.inFlight.set(0);
    this.flying.set({});
    if (summary.times > 0) this.lastMine.set(summary);
    // Um toast só (o `notice` é um slot único): o que foi minerado, o nível e a missão concluída.
    if (summary.times > 0) {
      const mission = completed ? ` · Missão concluída: ${completed}` : '';
      this.notify('success', formatMineSummary(summary) + mission);
    }
    if (usedVein && (failure || summary.veinDepleted)) void this.loadVeins();
    if (!failure) {
      // O minério do veio já entra no inventário, e a carta nova só vem no state.
      if (newOre) await this.safeFetch();
      return;
    }

    this.fail(failure);
    if (describeError(failure).status === 429) {
      // Limite de requisições: devolve o que faltou à fila e tenta de novo daqui a pouco.
      this.pending.update((p) => {
        const next = { ...p };
        for (const [k, n] of Object.entries(rest)) if (n > 0) next[Number(k)] = (next[Number(k)] ?? 0) + n;
        return next;
      });
      this.scheduleFlush(RETRY_429_MS);
    } else {
      await this.safeFetch();
    }
  }

  /** Aplica a resposta de um lote no veio ou na mina abandonada e a soma ao resumo. Devolve a missão concluída. */
  private applyVeinMining(res: MineVeinResult, summary: MineSummary): string | null {
    this.player.set(res.player);
    this.inventory.set(res.inventory);
    this.currentVein.set(res.current);
    summary.drops = sumOres(summary.drops, res.drops);
    summary.fee = sumOres(summary.fee ?? [], res.fee ?? []);
    summary.doubleDrops += res.doubleDrops;
    summary.xpGained += res.xpGained;
    summary.levelUp ||= res.levelUp;
    summary.times += res.mined;
    summary.veinDepleted ||= res.depleted;
    return this.mergeBoth(res.missions, res.dailyMissions);
  }

  /** O minério bruto ainda não tem carta na coleção. */
  private isNewCard(ore: OreType): boolean {
    return this.collection()?.find((c) => c.oreType === ore)?.stages.some((s) => s.stage === 'Raw' && !s.obtained) ?? false;
  }

  // ---- Veios ----

  /** Minas para ocupar. Só leitura: fica fora da fila, e uma falha não vira aviso (a tela oferece tentar de novo). */
  async loadVeins(): Promise<void> {
    const seq = ++this.veinsSeq;
    try {
      const res = await firstValueFrom(this.api.veins(this.veinFilter(), this.veinSort()));
      if (seq !== this.veinsSeq) return;
      this.veins.set(res);
      this.veinsFailed.set(false);
      // Com ação em andamento, a resposta dela é mais nova que esta consulta.
      if (!this.busy()) this.currentVein.set(res.current);
    } catch {
      if (seq === this.veinsSeq) this.veinsFailed.set(true);
    }
  }

  filterVeins(ore: OreType | null): Promise<void> {
    this.veinFilter.set(ore);
    return this.loadVeins();
  }

  sortVeins(sort: VeinSort | null): Promise<void> {
    this.veinSort.set(sort);
    return this.loadVeins();
  }

  /** Ocupa a mina, saindo da atual. As minerações na fila saem antes: elas são da mina antiga. */
  async occupyVein(vein: AvailableVein): Promise<OccupyVeinResult | null> {
    const res = await this.act(async () => {
      if (!(await this.flushAll())) return null;
      const r = await this.withRetry(() => firstValueFrom(this.api.occupyVein({ ownerId: vein.owner.publicId, mineNumber: vein.mineNumber, ...(vein.feePercent !== undefined && { feePercent: vein.feePercent }) })));
      this.currentVein.set(r.current);
      this.notify('success', `Você agora minera na ${veinLabel(r.current)}.`);
      return r;
    });
    void this.loadVeins();
    return res;
  }

  async leaveVein(): Promise<void> {
    await this.act(async () => {
      if (!(await this.flushAll())) return;
      await this.withRetry(() => firstValueFrom(this.api.leaveVein()));
      this.currentVein.set(null);
      this.notify('success', 'Você saiu da mina.');
    });
    void this.loadVeins();
  }

  /** Envia as minerações na fila. `false` = não saíram (429): o aviso já foi dado e elas continuam guardadas. */
  private async flushAll(): Promise<boolean> {
    await this.flushPending();
    return Object.keys(this.pending()).length === 0;
  }

  // ---- Demais ações: aplica o que veio e refaz o state ----

  collectCart(mineNumber: number): Promise<CollectCartResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.collectCart(mineNumber)));
      this.inventory.set(res.inventory);
      const completed = this.mergeBoth(res.missions, res.dailyMissions);
      await this.fetchState();
      const fee = res.fee?.length ? `Taxa recebida: ${formatOres(res.fee)}.` : '';
      const cart = res.total > 0 || !fee ? `Vagonete coletado: ${formatOres(res.collected)}.` : '';
      this.notify('success', [cart, fee].filter(Boolean).join(' '));
      this.announceCompleted(completed);
      return res;
    });
  }

  setProduction(mineNumber: number, focus: OreType): Promise<SetProductionResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.setProduction(mineNumber, focus)));
      this.inventory.set(res.inventory);
      this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', `${mineLabel(res.mine)} agora produz ${oreLabel(focus)}.`);
      return res;
    });
  }

  /** `null` volta ao nome padrão. A resposta traz a mina inteira e as missões alteradas: não precisa refazer o state. */
  renameMine(mineNumber: number, name: string | null): Promise<RenameMineResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.renameMine(mineNumber, name)));
      this.applyCart(res.mine);
      this.notify('success', res.mine.name ? `Mina ${mineNumber} agora se chama ${res.mine.name}.` : `Mina ${mineNumber} voltou ao nome padrão.`);
      this.announceCompleted(this.mergeMissions(res.missions));
      return res;
    });
  }

  upgradeCart(mineNumber: number): Promise<UpgradeCartResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.upgradeCart(mineNumber)));
      this.inventory.set(res.inventory);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', `${mineLabel(res.mine)}: vagonete ampliado para ${res.mine.cartCapacity}.`);
      this.announceCompleted(completed);
      return res;
    });
  }

  upgradeVein(mineNumber: number): Promise<UpgradeVeinResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.upgradeVein(mineNumber)));
      this.inventory.set(res.inventory);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', `${mineLabel(res.mine)}: veio ampliado para ${res.mine.vein?.capacity}.`);
      this.announceCompleted(completed);
      return res;
    });
  }

  /** Só vale para o próximo visitante. A resposta traz a mina inteira: não precisa refazer o state. */
  setVeinFee(mineNumber: number, feePercent: number): Promise<SetVeinFeeResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.setVeinFee(mineNumber, feePercent)));
      this.applyCart(res.mine);
      this.notify('success', `${mineLabel(res.mine)}: ${feePercent > 0 ? `taxa de ${feePercent}%` : 'sem taxa'} para o próximo visitante.`);
      return res;
    });
  }

  unlockMine(): Promise<UnlockMineResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.unlockMine()));
      this.inventory.set(res.inventory);
      this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', `Mina ${res.mine.mineNumber} desbloqueada!`);
      return res;
    });
  }

  distributeSkill(skillType: SkillType): Promise<DistributeSkillResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.distributeSkill(skillType)));
      this.skills.set(res.skills);
      this.player.update((p) => (p ? { ...p, skillPoints: res.skillPoints } : p));
      this.mergeMissions(res.missions);
      await this.fetchState();
      return res;
    });
  }

  loadFullInventory(): Promise<void> {
    return this.enqueue(async () => {
      try {
        this.fullInventory.set((await firstValueFrom(this.api.inventory())).items);
      } catch (e) {
        this.fail(e);
      }
    });
  }

  craft(gem: GemType, stage: Exclude<ItemStage, 'Raw'>, times: number): Promise<CraftResult | null> {
    this.crafting.set(true);
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.craft({ gem, stage, times })));
      this.fullInventory.set(res.inventory.items);
      const completed = this.mergeBoth(res.missions, res.dailyMissions);
      await this.fetchState();
      this.notify('success', `Lapidado: ${res.crafted.quantity}× ${oreLabel(gem)} ${stageLabel(stage).toLowerCase()}.`);
      this.announceCompleted(completed);
      return res;
    }).finally(() => this.crafting.set(false));
  }

  // ---- Poções ----

  brew(type: PotionType, times: number): Promise<BrewResult | null> {
    this.crafting.set(true);
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.brew({ type, times })));
      this.fullInventory.set(res.inventory.items);
      this.potions.set(res.potions);
      const completed = this.mergeBoth(res.missions, res.dailyMissions);
      await this.fetchState();
      this.notify('success', `Criada: ${res.brewed.quantity}× ${potionLabel(type)}.`);
      this.announceCompleted(completed);
      return res;
    }).finally(() => this.crafting.set(false));
  }

  usePotion(type: PotionType): Promise<UsePotionResult | null> {
    return this.act(async () => {
      // Envia antes as minerações na fila: sem isso o servidor veria a barra mais cheia do que a tela mostra.
      if (!(await this.flushAll())) return null; // a poção fica guardada
      const res = await this.withRetry(() => firstValueFrom(this.api.usePotion(type)));
      this.player.set(res.player);
      this.potions.set(res.potions);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      const gained: string[] = [];
      if (res.energyGained > 0) gained.push(`+${res.energyGained} de energia`);
      if (res.exploreEnergyGained > 0) gained.push(`+${res.exploreEnergyGained} de exploração`);
      this.notify('success', `${potionLabel(type)}: ${gained.join(' e ')}.`);
      this.announceCompleted(completed);
      return res;
    });
  }

  // ---- Depósitos: aplica a resposta e refaz o state (workshop e `canAfford` dependem do inventário) ----

  rotateDeposit(id: number): Promise<RotateDepositResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.rotateDeposit(id)));
      this.inventory.set(res.inventory);
      this.applyRawToFullInventory(res.inventory);
      this.deposits.set(res.deposits);
      await this.fetchState();
      this.notify('success', res.spent ? `Oferta trocada por ${formatOres([res.spent])}.` : 'Oferta trocada (grátis).');
      return res;
    });
  }

  attackDeposit(id: number, body: AttackRequest): Promise<AttackResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.attackDeposit(id, { ...body, preview: false })));
      // Fica na store: com a defesa em zero, a tela de ataque some assim que os depósitos mudam.
      this.attackResult.set(res);
      this.player.set(res.player);
      this.applyFullInventory(res.inventory.items);
      this.deposits.set(res.deposits);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      this.announceCompleted(completed);
      return res;
    });
  }

  /** Prévia do ataque: não grava nada, então fica fora da fila de ações (quem chama descarta respostas velhas). */
  previewAttack(id: number, body: AttackRequest): Promise<AttackResult> {
    return firstValueFrom(this.api.attackDeposit(id, { ...body, preview: true }));
  }

  mineDeposit(id: number, times: number): Promise<MineDepositResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.mineDeposit(id, times)));
      this.player.set(res.player);
      this.inventory.set(res.inventory);
      this.applyRawToFullInventory(res.inventory);
      this.deposits.set(res.deposits);
      const completed = this.mergeBoth(res.missions, res.dailyMissions);
      await this.fetchState();
      const parts = [`Extraído: ${formatOres(res.drops)} (+${res.xpGained} XP).`];
      if (res.depleted) parts.push('Depósito esgotado.');
      if (res.levelUp) parts.push('Você subiu de nível!');
      this.notify('success', parts.join(' '));
      this.announceCompleted(completed);
      return res;
    });
  }

  // ---- Incursões do golem ----

  /** Prévia da carga: não grava nada, então fica fora da fila de ações (quem chama descarta respostas velhas). */
  previewIncursion(id: number, body: SendIncursionRequest): Promise<SendIncursionResult> {
    return firstValueFrom(this.api.sendIncursion(id, { ...body, preview: true }));
  }

  suggestIncursion(id: number): Promise<SuggestIncursionResult | null> {
    return this.act(() => firstValueFrom(this.api.suggestIncursion(id)));
  }

  sendIncursion(id: number, body: SendIncursionRequest): Promise<SendIncursionResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.sendIncursion(id, { ...body, preview: false })));
      this.applyFullInventory(res.inventory.items);
      this.incursions.set(res.incursions);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', 'O golem partiu.');
      this.announceCompleted(completed);
      return res;
    });
  }

  recallIncursion(id: number): Promise<RecallIncursionResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.recallIncursion(id)));
      this.incursions.set(res.incursions);
      await this.fetchState();
      this.notify('success', 'O golem voltou. Colete o que ele trouxe.');
      return res;
    });
  }

  collectIncursion(id: number): Promise<CollectIncursionResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.collectIncursion(id)));
      this.player.set(res.player);
      this.applyFullInventory(res.inventory.items);
      this.incursions.set(res.incursions);
      const completed = this.mergeMissions(res.missions);
      await this.fetchState();
      const parts = [res.rewards.length ? `O golem trouxe: ${formatOres(res.rewards)} (+${res.xpGained} XP).` : 'O golem voltou sem minérios.'];
      if (res.leftovers.quartz > 0 || res.leftovers.gems.length > 0) parts.push('As sobras da carga voltaram ao inventário.');
      if (res.levelUp) parts.push('Você subiu de nível!');
      if (completed) parts.push(`Missão concluída: ${completed}.`);
      this.notify('success', parts.join(' '));
      return res;
    });
  }

  // ---- Golens dos outros jogadores ----

  /** Só leitura e opcional para o jogo: fica fora da fila e uma falha devolve `null`, sem aviso. */
  async golemsWorld(): Promise<GolemsWorld | null> {
    try {
      return await firstValueFrom(this.api.golemsWorld());
    } catch {
      return null;
    }
  }

  /** `null` volta ao nome automático. A resposta traz o jogador inteiro: não precisa refazer o state. */
  setNickname(nickname: string | null): Promise<SetNicknameResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.setNickname(nickname)));
      this.player.set(res.player);
      this.notify('success', `Agora você aparece como ${res.player.name}.`);
      return res;
    });
  }

  claimMission(missionType: MissionType): Promise<ClaimMissionResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.claimMission(missionType)));
      this.player.set(res.player);
      this.inventory.set(res.inventory);
      this.mergeMissions(res.missions);
      await this.fetchState();
      this.notify('success', res.levelUp ? 'Recompensa resgatada. Você subiu de nível!' : 'Recompensa resgatada.');
      return res;
    });
  }

  claimDaily(type: DailyMissionType): Promise<DailyClaimResult | null> {
    return this.claimDailyWith(
      () => firstValueFrom(this.api.claimDaily(type)),
      'Recompensa do dia resgatada.',
      'Recompensa do dia resgatada. Você subiu de nível!',
    );
  }

  claimDailyChest(): Promise<DailyClaimResult | null> {
    return this.claimDailyWith(
      () => firstValueFrom(this.api.claimDailyChest()),
      'Baú do dia aberto.',
      'Baú do dia aberto. Você subiu de nível!',
    );
  }

  private claimDailyWith(call: () => Promise<DailyClaimResult>, ok: string, okLevelUp: string): Promise<DailyClaimResult | null> {
    return this.act(async () => {
      const streakBefore = this.daily()?.streak.days ?? 0;
      // Em erro (inclusive `DailyNotFound` com o dia virado) o `act` já refaz o state.
      const res = await this.withRetry(call);
      this.player.set(res.player);
      this.inventory.set(res.inventory);
      this.daily.set(res.daily);
      // A recompensa pode trazer minério novo, e a coleção só vem no state.
      await this.fetchState();
      this.notify('success', res.levelUp ? okLevelUp : ok);
      if (res.daily.streak.days > streakBefore) this.notify('success', `Sequência de ${res.daily.streak.days} dias!`);
      return res;
    });
  }

  // ---- Internos ----

  private async fetchState(): Promise<void> {
    const received = Date.now();
    const s: ShardsState = await firstValueFrom(this.api.state());
    this.offsetMs.set(Date.parse(s.serverTimeUtc) - received);
    this.tick.set(received);
    const asOfMs = Date.parse(s.serverTimeUtc);

    this.player.set(s.player);
    this.skills.set(s.skills);
    this.inventory.set(s.inventory);
    this.mines.set(s.mines.map((m) => ({ ...m, asOfMs })));
    this.missions.set(s.missions);
    this.daily.set(s.daily ?? null);
    this.nextMine.set(s.nextMine);
    this.productions.set(s.productions);
    this.mineSlots.set(s.mineSlots ?? null);
    this.cartUpgrades.set(s.cartUpgrades ?? []);
    this.veinUpgrades.set(s.veinUpgrades ?? []);
    this.maxVeinFee.set(s.maxVeinFeePercent ?? null);
    this.workshop.set(s.workshop ?? []);
    this.potions.set(s.potions ?? null);
    this.ores.set(s.ores ?? []);
    this.applyCollection(s.collection);
    this.combat.set(s.combat ?? null);
    this.deposits.set(s.deposits ?? null);
    if (!s.deposits && this.tab() === 'deposits') this.tab.set('mines');
    this.incursions.set(s.incursions ?? null);
    if (!s.incursions && this.tab() === 'incursions') this.tab.set('mines');
    this.hasVeins.set(s.currentVein !== undefined);
    this.currentVein.set(s.currentVein ?? null);
    this.loaded.set(true);
  }

  /** Guarda a coleção e separa as cartas desbloqueadas desde o último `state`. */
  private applyCollection(next: CollectionEntry[] | undefined): void {
    const user = this.auth.userId() ?? 'anon';
    const before = user === this.cardsUser ? this.collection() : null;
    this.collection.set(next ?? null);
    if (!next) return;

    this.cardsUser = user;
    if (!before) return;
    const known = new Set(obtainedKeys(before));
    for (const c of next) {
      for (const s of c.stages) {
        if (s.obtained && !known.has(cardKey(c.oreType, s.stage))) this.unlockedCards.push(`${oreLabel(c.oreType)} (${stageLabel(s.stage).toLowerCase()})`);
      }
    }
  }

  /** O usuário abriu a carta: some o selo "Nova", já na tela e depois no servidor. */
  async markCardSeen(ore: OreType): Promise<void> {
    if (!this.newCards().has(ore)) return;
    this.collection.update((list) =>
      list && list.map((c) => (c.oreType === ore ? { ...c, stages: c.stages.map((s) => (s.obtained ? { ...s, seen: true } : s)) } : c)),
    );
    try {
      await this.enqueue(async () => this.collection.set(await this.withRetry(() => firstValueFrom(this.api.markCardSeen(ore)))));
    } catch {
      // Só o selo depende disto: não vale um aviso de erro. Ele volta no próximo `state` e some ao abrir de novo.
    }
  }

  /** Resgata a recompensa de um acabamento obtido. */
  claimCard(ore: OreType, stage: ItemStage): Promise<CollectionClaimResult | null> {
    return this.act(async () => {
      const res = await this.withRetry(() => firstValueFrom(this.api.claimCard(ore, stage)));
      this.player.set(res.player);
      this.inventory.set(res.inventory);
      this.collection.set(res.collection);
      await this.fetchState();
      this.notify('success', `Recompensa da carta: ${rewardText(res.rewards)}.${res.levelUp ? ' Você subiu de nível!' : ''}`);
      return res;
    });
  }

  /** O `notice` é um slot único: junta as cartas novas ao aviso que a ação acabou de dar (`since` = `seq` no início dela). */
  private announceCards(since: number): void {
    if (this.unlockedCards.length === 0) return;
    const text = `${this.unlockedCards.length === 1 ? 'Carta nova' : 'Cartas novas'}: ${this.unlockedCards.join(', ')}`;
    this.unlockedCards = [];
    const current = this.notice();
    if (current && current.id > since) this.notify(current.kind, `${current.text} · ${text}`);
    else this.notify('success', text);
  }

  private async safeFetch(): Promise<void> {
    try {
      await this.fetchState();
    } catch (e) {
      this.fail(e);
    }
  }

  /** Executa uma ação na fila. Em erro, avisa, refaz o state e devolve `null`. */
  private act<T>(fn: () => Promise<T>): Promise<T | null> {
    return this.enqueue(async () => {
      try {
        return await fn();
      } catch (e) {
        this.fail(e);
        await this.safeFetch();
        return null;
      }
    });
  }

  /** Um `409 ConcurrencyConflict` repete a ação uma vez (contrato, seção 5). */
  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (describeError(e).status === 409) return await fn();
      throw e;
    }
  }

  /** Ações em série: a resposta de uma nunca é atropelada pelo `state` de outra. */
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    this.queued.update((n) => n + 1);
    const run = this.chain.then(async () => {
      const since = this.seq;
      try {
        return await fn();
      } finally {
        this.announceCards(since);
      }
    });
    this.chain = run.catch(() => undefined).finally(() => this.queued.update((n) => n - 1));
    return run;
  }

  /** O servidor devolveu o inventário completo: atualiza também a lista de brutos. */
  private applyFullInventory(items: InventoryItem[]): void {
    this.fullInventory.set(items);
    this.inventory.set(items.filter((i) => i.stage === 'Raw').map((i) => ({ oreType: i.oreType, quantity: i.quantity })));
  }

  /** Trocar e extrair devolvem só o minério bruto: atualiza as linhas `Raw` do inventário completo e mantém os estágios lapidados. */
  private applyRawToFullInventory(raw: OreAmount[]): void {
    const order = this.ores().map((o) => o.oreType);
    const rank = (o: OreType) => (order.includes(o) ? order.indexOf(o) : order.length);
    const stages: ItemStage[] = ['Raw', 'Polished', 'Faceted'];
    const rawItems: InventoryItem[] = raw.filter((r) => r.quantity > 0).map((r) => ({ oreType: r.oreType, stage: 'Raw', quantity: r.quantity }));
    this.fullInventory.update((items) =>
      [...items.filter((i) => i.stage !== 'Raw'), ...rawItems].sort((a, b) => rank(a.oreType) - rank(b.oreType) || stages.indexOf(a.stage) - stages.indexOf(b.stage)),
    );
  }

  /** Troca o vagonete da mina pelo que o servidor devolveu (`cartAmount` vale agora). */
  private applyCart(cart: MineState): void {
    const asOfMs = this.nowMs();
    this.mines.update((list) => list.map((m) => (m.mineNumber === cart.mineNumber ? { ...cart, asOfMs } : m)));
  }

  private addToInventory(drops: OreAmount[]): void {
    this.inventory.update((inv) => sumOres(inv, drops));
  }

  /** Mescla por `type`: troca a existente, remove `Claimed`, adiciona a nova (contrato, seção 4). Devolve a última que passou a `Completed`. */
  mergeMissions(changed: Mission[] | undefined): string | null {
    if (!changed?.length) return null;
    const before = this.missions();
    this.missions.update((list) => {
      const next = [...list];
      for (const m of changed) {
        const i = next.findIndex((x) => x.type === m.type);
        if (m.status === 'Claimed') {
          if (i >= 0) next.splice(i, 1);
        } else if (i >= 0) next[i] = m;
        else next.push(m);
      }
      return next;
    });
    return newlyCompleted(before, changed);
  }

  /** Mescla as diárias por `type`. Diferente do tutorial, `Claimed` NÃO sai da lista até a virada do dia. */
  mergeDaily(changed: DailyMission[] | undefined): string | null {
    const d = this.daily();
    if (!d || !changed?.length) return null;
    const missions = [...d.missions];
    for (const m of changed) {
      const i = missions.findIndex((x) => x.type === m.type);
      if (i >= 0) missions[i] = m;
      else missions.push(m);
    }
    this.daily.set({ ...d, missions });
    return newlyCompleted(d.missions, changed);
  }

  private mergeBoth(missions: Mission[] | undefined, daily: DailyMission[] | undefined): string | null {
    const a = this.mergeMissions(missions);
    const b = this.mergeDaily(daily);
    return b ?? a;
  }

  /** O `notice` é um slot único: em lote, só a última conclusão aparece. */
  private announceCompleted(name: string | null): void {
    if (name) this.notify('info', `Missão concluída: ${name}`);
  }

  private fail(err: unknown): void {
    this.notify('error', describeError(err).message);
  }

  notify(kind: Notice['kind'], text: string): void {
    this.notice.set({ id: ++this.seq, kind, text });
  }
}

/** Nome da última missão de `changed` que estava ativa e passou a `Completed`. */
function newlyCompleted(before: { type: string; status: string }[], changed: { type: string; name: string; status: string }[]): string | null {
  let name: string | null = null;
  for (const m of changed) {
    if (m.status === 'Completed' && before.find((x) => x.type === m.type)?.status !== 'Completed') name = m.name;
  }
  return name;
}

/** Energia ao vivo a partir do último valor do servidor e de quando chega o próximo ponto. */
function regenerate(energy: number, max: number, secondsPer: number, nextAtUtc: string | null, nowMs: number): EnergyLive {
  if (!nextAtUtc) return { energy, nextAtMs: null };
  const next = Date.parse(nextAtUtc);
  if (nowMs < next) return { energy, nextAtMs: next };

  const stepMs = secondsPer * 1000;
  const gained = 1 + Math.floor((nowMs - next) / stepMs);
  const live = Math.min(max, energy + gained);
  return { energy: live, nextAtMs: live >= max ? null : next + gained * stepMs };
}

function sumOres(base: OreAmount[], extra: OreAmount[]): OreAmount[] {
  const out = base.map((o) => ({ ...o }));
  for (const e of extra) {
    const found = out.find((o) => o.oreType === e.oreType);
    if (found) found.quantity += e.quantity;
    else out.push({ ...e });
  }
  return out;
}

/** Texto do que um lote de mineração rendeu (toast e resumo da aba de minas). */
export function formatMineSummary(s: MineSummary): string {
  const drops = s.drops.map((d) => `+${d.quantity} ${oreLabel(d.oreType)}`).join(', ');
  const fee = s.fee?.length ? ` · taxa do dono: ${formatOres(s.fee)}` : '';
  const where = s.toCart ? ' (no vagonete)' : '';
  const extra = s.doubleDrops > 0 ? ` · ${s.doubleDrops} em dobro` : '';
  return `${s.times}× minerado: ${drops || 'nada sobrou'}${where}${fee} · +${s.xpGained} XP${extra}${s.levelUp ? ' · Subiu de nível!' : ''}${s.veinDepleted ? ' · O veio acabou: escolha outra mina' : ''}`;
}

export function formatOres(list: OreAmount[]): string {
  return list.length ? list.map((o) => `${o.quantity} ${oreLabel(o.oreType)}`).join(', ') : 'nada';
}
