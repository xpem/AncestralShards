export type OreType = 'Quartz' | 'Ruby' | 'Sapphire' | 'Emerald' | 'Amethyst' | 'Orpiment' | 'Jasper' | 'Aragonite'
  | 'Turquoise' | 'Agate' | 'Citrine';
export type OreKind = 'Currency' | 'Gem' | 'Exclusive';
/** O elemento de um minério é um chacra: Root (Raiz), Flow (Fluxo), Sun (Sol), Heart (Coração), Voice (Voz), Vision (Visão) e Crown (Coroa). Só o quartzo é Neutral. */
export type Element = 'Neutral' | 'Root' | 'Flow' | 'Sun' | 'Heart' | 'Voice' | 'Vision' | 'Crown';
export type SkillType = 'DoubleDrop' | 'MineSlots' | 'CartCapacity' | 'Workshop' | 'Deposits' | 'GemAttack'
  | 'MaxEnergy' | 'MaxExploreEnergy' | 'Alchemy' | 'Incursions' | 'GolemCapacity' | 'VeinCapacity';
export type ItemStage = 'Raw' | 'Polished' | 'Faceted';
export type GemType = Exclude<OreType, 'Quartz'>;
/** Estágios que atacam, defendem e saem da oficina (bruto não conta). */
export type CraftedStage = Exclude<ItemStage, 'Raw'>;
export type MissionType =
  | 'FirstPickaxe' | 'Specialization' | 'OperationalExpansion' | 'FirstGem'
  | 'CartTraining' | 'CartUpgrade' | 'OpenWorkshop' | 'FirstPolish' | 'FirstFacet'
  | 'Diversification' | 'Collector' | 'PolishBatch' | 'FullSet' | 'FacetBatch'
  | 'ThirdMine' | 'FullCart' | 'DoubleLuck' | 'FirstAttack' | 'VaultOpened' | 'Extractor'
  | 'DoubleDropTraining' | 'CartLevel3' | 'OpenDeposits' | 'NameMine' | 'MaxEnergyTraining' | 'DepositDepleted'
  | 'GemAttackTraining' | 'MaxExploreTraining' | 'CartLevel6'
  | 'AlchemyTraining' | 'FirstBrew' | 'FirstPotion' | 'AncestralBrew' | 'CartLevel2'
  | 'IncursionTraining' | 'FirstIncursion' | 'RouteCleared' | 'GolemCapacityTraining'
  | 'VeinTraining' | 'VeinUpgrade';
export type DailyMissionType = 'Login' | 'Energy' | 'Cart' | 'Quartz' | 'Gems' | 'Polish' | 'Facet' | 'Explore' | 'Brew';
export type MissionStatus = 'Active' | 'Completed' | 'Claimed';

export interface OreAmount { oreType: OreType; quantity: number; }
export interface Drop { oreType: OreType; chance: number; xp: number; }   // chance de 0 a 1

export interface Player {
  level: number; experience: number; experienceToNextLevel: number; skillPoints: number;
  energy: number; maxEnergy: number; secondsPerEnergy: number; nextEnergyAtUtc: string | null;
  /** Segunda barra: só o contra-ataque e a extração de depósitos a gastam. */
  exploreEnergy: number; exploreMaxEnergy: number; exploreSecondsPerEnergy: number; nextExploreEnergyAtUtc: string | null;
  /** Identidade pública: o que os outros jogadores veem. Ausente = servidor antigo, sem a lista de golens. */
  publicId?: string;
  /** Apelido ou nome automático ("Mineiro 4F2A"). */
  name?: string;
  /** Só o apelido escolhido; `null` = nome automático. */
  nickname?: string | null;
}
/** O que falta para subir o PRÓXIMO nível de uma skill. `met: false` = bloqueada (subir dá `SkillLocked`, sem gastar o ponto). */
export interface SkillRequirement {
  minPlayerLevel: number;
  requiresSkill: SkillType | null; requiresSkillLevel: number;
  met: boolean;
}
export interface Skill {
  type: SkillType; level: number; maxLevel: number;
  /** Pontos que cada nível soma ao teto da barra (só nas skills de energia). */
  pointsPerLevel?: number | null;
  /** `null` no nível máximo ou quando a skill não tem pré-requisito. */
  nextRequirement: SkillRequirement | null;
}
export interface MineState {
  mineNumber: number; production: OreType; cartLevel: number; cartCapacity: number; cartAmount: number;
  cartFullAtUtc: string | null; oresPerMinute: number;
  /** Nome dado pelo jogador; `null` = padrão "Mina N". Ausente = servidor antigo, que ainda não renomeia. */
  name?: string | null;
  /** O veio desta mina, que só os outros jogadores mineram. Ausente = servidor antigo, sem veios. */
  vein?: OwnVein;
}
export interface MissionReward { xp: number; ores: OreAmount[]; }
export interface Mission {
  type: MissionType; name: string; description: string; status: MissionStatus;
  progress: number; goal: number; reward: MissionReward;
}
export interface DailyMission {
  type: DailyMissionType; name: string; description: string; status: MissionStatus;
  progress: number; goal: number; reward: MissionReward;
}
export interface DailyChest { claimed: boolean; canClaim: boolean; reward: MissionReward; }   // reward = do PRÓXIMO baú
export interface DailyStreak { days: number; cycleDays: number; }                              // days = 0 se quebrou
export interface DailyState {
  day: string;                 // 'yyyy-MM-dd' (dia do jogo, vira em resetsAtUtc)
  resetsAtUtc: string;
  missions: DailyMission[];
  chest: DailyChest;
  streak: DailyStreak;
}
export interface DailyClaimResult {
  rewards: MissionReward; levelUp: boolean; player: Player; inventory: OreAmount[]; daily: DailyState;
}
export interface NextMine { mineNumber: number; cost: OreAmount[]; canAfford: boolean; hasSlot: boolean; }
export interface NextCartUpgrade { level: number; capacity: number; cost: OreAmount[]; canAfford: boolean; skillAllows: boolean; }
export interface MineCartUpgrade { mineNumber: number; cartLevel: number; next: NextCartUpgrade | null; }   // next null = nível máximo
/** Ampliação do veio, no formato da do vagonete (`capacity` = tamanho do veio). */
export interface MineVeinUpgrade { mineNumber: number; veinLevel: number; next: NextCartUpgrade | null; }
export interface MineSlots { used: number; total: number; }               // total nunca fica abaixo de used
export interface ProductionOption { focus: OreType; switchCost: OreAmount[]; drops: Drop[]; canAfford: boolean; }

export interface InventoryItem { oreType: OreType; stage: ItemStage; quantity: number; }
export interface InventoryRes { items: InventoryItem[]; }
export interface WorkshopGem { oreType: GemType; available: number; canAfford: boolean; }
export interface WorkshopRecipe {
  stage: CraftedStage; level: number; inputQuantity: number; cost: OreAmount[];
  skillAllows: boolean; gems: WorkshopGem[];
}
export interface CraftRequest { gem: GemType; stage: CraftedStage; times?: number; }
export interface CraftResult {
  crafted: InventoryItem; spent: InventoryItem[]; inventory: InventoryRes; missions: Mission[]; dailyMissions: DailyMission[];
}

// ---- Poções (docs/PEDIDO-BACKEND-POCOES.md) ----
export type PotionType = 'Mining' | 'Explore' | 'Ancestral';
export interface Potion {
  type: PotionType;
  /** Nível da skill Alchemy que libera a receita. */
  level: number;
  /** Quanto recupera em cada barra (0 = não mexe nela). */
  energy: number; exploreEnergy: number;
  /** Gemas brutas gastas por poção. */
  cost: OreAmount[];
  /** Poções guardadas. */
  quantity: number;
  skillAllows: boolean; canAfford: boolean;
}
export interface PotionsState {
  /** Usos que restam hoje em cada barra; uma poção das duas barras gasta os dois. */
  energyUsesLeft: number; exploreUsesLeft: number;
  resetsAtUtc: string;
  items: Potion[];
}
export interface BrewRequest { type: PotionType; times?: number; }
export interface BrewResult {
  brewed: { type: PotionType; quantity: number }; spent: InventoryItem[]; inventory: InventoryRes; potions: PotionsState;
  missions: Mission[]; dailyMissions: DailyMission[];
}
/** `energyGained` e `exploreEnergyGained` são o que entrou de fato (o que passa do teto se perde). */
export interface UsePotionResult {
  type: PotionType; energyGained: number; exploreEnergyGained: number; player: Player; potions: PotionsState; missions: Mission[];
}

// ---- Catálogo e combate (state.ores / state.combat) ----
export interface OreAttack { stage: ItemStage; attack: number; }
export interface OreDefense { stage: ItemStage; defense: number; }
export interface OreInfo {
  oreType: OreType; kind: OreKind; element: Element; craftable: boolean;
  attack: OreAttack[]; defense: OreDefense[];
  /** Raridade como depósito (igual a `deposits.items[].rarity`); `null` = não aparece em depósitos. Ausente em servidor antigo. */
  rarity?: number | null;
  /** Primeira rota de incursão em que o minério pode sair; `null` = em nenhuma. Ausente em servidor antigo. */
  incursionRoute?: number | null;
}
export interface Effectiveness { attacker: Element; defender: Element; multiplier: number; }   // par ausente vale 1
export interface Combat {
  effectiveness: Effectiveness[]; energyPerCounterPoint: number;
  /** Dano a mais das gemas atacantes por nível da skill GemAttack (0,02 = +2%). Ausente em servidor antigo. */
  gemAttackBonusPerLevel?: number;
}

// ---- Coleção (docs/PEDIDO-BACKEND-COLECAO.md) ----
/** `obtained` é permanente: gastar tudo não desfaz. */
export interface CollectionStage {
  stage: ItemStage; obtained: boolean;
  /** `null` também para o que já era do jogador antes da coleção existir. */
  obtainedAtUtc: string | null;
  /** O jogador já abriu a carta depois de obter este acabamento (vale em qualquer aparelho). */
  seen: boolean;
  /** A recompensa já foi resgatada; sai uma vez só. */
  claimed: boolean;
  reward: MissionReward;
}
/** Uma carta; `stages` traz só os acabamentos possíveis do minério, do pior ao melhor. */
export interface CollectionEntry { oreType: OreType; stages: CollectionStage[]; }
export interface CollectionClaimResult {
  rewards: MissionReward; levelUp: boolean; player: Player; inventory: OreAmount[]; collection: CollectionEntry[];
}

// ---- Depósitos (minas finitas) ----
export type DepositStatus = 'Sealed' | 'Open' | 'Depleted' | 'Expired';
export interface Deposit {
  id: number;
  /** Posição da oferta na semana. A dificuldade NÃO vem do slot: vem do minério (`rarity`). */
  slot: number;
  /** Minério que o depósito rende (sorteado; o quartzo nunca aparece). */
  oreType: OreType;
  /** Raridade do minério (1 a `maxTier`); define a defesa e o contra-ataque. */
  rarity: number;
  /** Nome da faixa vindo da configuração (hoje Light, Medium, Hard); não presuma o conjunto. */
  tier: string;
  /** Elemento do minério. */
  element: Element;
  defenseCurrent: number; defenseMax: number; stockRemaining: number; stockMax: number;
  status: DepositStatus; canRotate: boolean; canAttack: boolean; canMine: boolean;
  /** Contra-ataque por ponto de dano (0,05 = 5%). */
  counterRatio: number;
  /** Próximo passo da regeneração da defesa derrubada: quando e quantos pontos. `null` = não regenera; ausente em servidor antigo. */
  nextDefenseRegenAtUtc?: string | null; nextDefenseRegen?: number;
  /** Fim da oferta intocada (virada da semana); `null` se já foi atacada. */
  expiresAtUtc: string | null;
  /** Unidades do minério extraídas por PONTO de energia de exploração. */
  unitsPerEnergy: number;
  /** XP por ponto de energia de exploração gasto na extração. */
  xpPerEnergy: number;
}
export interface DepositRerolls { used: number; freeLeft: number; nextCost: OreAmount | null; canAfford: boolean; }
export interface DepositsState {
  weekStart: string; resetsAtUtc: string; openCount: number; maxOpen: number;
  /** Raridade mais alta liberada pela skill Deposits (0 a `maxTier`) e a mais alta do jogo. */
  unlockedTier: number; maxTier: number;
  rerolls: DepositRerolls; items: Deposit[];
}
export interface RotateDepositResult { deposit: Deposit; spent: OreAmount | null; inventory: OreAmount[]; deposits: DepositsState; }

/** Pilha no CORPO do ataque (campo `ore`)... */
export interface GemStackRequest { ore: GemType; stage: CraftedStage; quantity: number; }
/** ...e na RESPOSTA (campo `oreType`). */
export interface GemStack { oreType: GemType; stage: CraftedStage; quantity: number; }
export interface AttackRequest { attackers: GemStackRequest[]; defenders?: GemStackRequest[]; preview?: boolean; }
export interface AttackResult {
  preview: boolean; canConfirm: boolean;
  /** Na prévia, código do erro que o ataque real daria (`NotEnoughResources`, `NotEnoughExploreEnergy` ou `TooManyOpenDeposits`). */
  blocker: ShardsErrorCode | null;
  defenseBefore: number; damageDealt: number; defenseAfter: number; broken: boolean;
  attackersUsed: GemStack[]; defendersUsed: GemStack[];
  counterAttack: number; absorbed: number; unabsorbed: number;
  energyCost: number; exploreEnergyAfter: number;
  deposit: Deposit; inventory: InventoryRes; player: Player; deposits: DepositsState; missions: Mission[];
}
export interface MineDepositRequest { times?: number; }
export interface MineDepositResult {
  units: number; drops: OreAmount[]; xpGained: number; levelUp: boolean; energyCost: number; depleted: boolean;
  deposit: Deposit; inventory: OreAmount[]; player: Player; deposits: DepositsState; missions: Mission[];
  /** Ausente = servidor antigo, sem a diária `Explore`. */
  dailyMissions?: DailyMission[];
}

// ---- Incursões do golem (docs/PEDIDO-BACKEND-INCURSOES.md) ----
export type IncursionStatus = 'Available' | 'Running' | 'Finished' | 'Collected' | 'Expired';
export type IncursionEndReason = 'Cleared' | 'OutOfFuel' | 'OutOfAttack' | 'Recalled';
export interface IncursionChamber {
  number: number; oreType: OreType; element: Element; defense: number;
  /** Unidades brutas do minério que a câmara paga. */
  reward: number;
  cleared: boolean;
  /** Quando o golem vence a câmara; `null` antes do envio e nas que ele não vence. */
  endsAtUtc: string | null;
  /** Gasto da câmara: `fuel` ao entrar; `counterFuel` e `gemsUsed` ao vencer. Zerado onde o golem não entra; ausente em servidor antigo. */
  fuel?: number; counterFuel?: number; gemsUsed?: GemStack[];
}
export interface Incursion {
  id: number; route: number;
  /** Nome da dificuldade vindo da configuração (hoje Light, Medium, Hard). */
  name: string;
  status: IncursionStatus; skillAllows: boolean; canSend: boolean;
  chamberMinutes: number; fuelPerChamber: number; counterRatio: number; xpPerChamber: number;
  sentAtUtc: string | null; endsAtUtc: string | null;
  /** Só em Finished e Collected. */
  endReason: IncursionEndReason | null;
  /** O que o golem levou; `null` antes do envio, ausente em servidor antigo. */
  load?: { quartz: number; gems: GemStack[] } | null;
  chambers: IncursionChamber[];
}
export interface IncursionsState {
  resetsAtUtc: string; quartzPerCounterPoint: number;
  /** Gemas que o golem carrega (ataque + defesa); o quartzo não ocupa espaço. */
  capacity: number;
  /** A rota que está com o golem (em andamento ou à espera da coleta); `null` = golem livre. */
  activeId: number | null;
  items: Incursion[];
}
export interface SendIncursionRequest { quartz: number; attackers: GemStackRequest[]; defenders: GemStackRequest[]; preview?: boolean; }
export interface IncursionLeftovers { quartz: number; gems: GemStack[]; }
export interface IncursionChamberResult {
  number: number; cleared: boolean; fuel: number; counterFuel: number;
  attackersUsed: GemStack[]; defendersUsed: GemStack[]; reward: OreAmount;
}
export interface SendIncursionResult {
  preview: boolean; canConfirm: boolean;
  /** Na prévia, código do erro que o envio real daria. */
  blocker: ShardsErrorCode | null;
  chambersCleared: number; endReason: IncursionEndReason; endsAtUtc: string; xpGained: number; load: number; capacity: number;
  chambers: IncursionChamberResult[]; leftovers: IncursionLeftovers; inventory: InventoryRes; incursions: IncursionsState; missions: Mission[];
}
/** Carga pronta para o envio; vazia se não der para vencer nem a primeira câmara. */
export interface SuggestIncursionResult { quartz: number; attackers: GemStack[]; defenders: GemStack[]; }
export interface RecallIncursionResult { incursions: IncursionsState; }
export interface CollectIncursionResult {
  rewards: OreAmount[]; leftovers: IncursionLeftovers; xpGained: number; levelUp: boolean; chambersCleared: number; endReason: IncursionEndReason;
  player: Player; inventory: InventoryRes; incursions: IncursionsState; collection: CollectionEntry[]; missions: Mission[];
}

/** Os golens dos outros jogadores (`GET /Shards/golems/world`). */
export interface WorldPlayer { publicId: string; name: string; level: number; isBot: boolean; }
export interface WorldIncursion {
  route: number; name: string;
  /** Total de câmaras da rota, não o de vencidas. */
  chamberCount: number; chamberMinutes: number; sentAtUtc: string;
  /** Só na lista dos que voltaram; `null` em rota. */
  returnedAtUtc: string | null; routeCleared: boolean | null;
  /** Só as já vencidas: o servidor não conta o que ainda não aconteceu. */
  chambersCleared: { number: number; oreType: OreType; quantity: number }[];
}
export interface WorldGolem {
  player: WorldPlayer;
  /** Hoje só `Incursion`; ignore o que não conhecer. */
  activity: string;
  incursion?: WorldIncursion | null;
}
export interface GolemsWorld { serverTimeUtc: string; active: WorldGolem[]; returned: WorldGolem[]; }
export interface SetNicknameRequest { nickname: string | null; }
export interface SetNicknameResult { player: Player; }

// ---- Veios (docs/PEDIDO-BACKEND-VEIOS.md): a energia é gasta na mina de outro jogador ----
/** O veio de uma mina do próprio jogador; `occupant` = quem está minerando nela. */
export interface OwnVein {
  remaining: number; capacity: number; occupant: WorldPlayer | null;
  // Os três abaixo: ausentes = servidor antigo, sem a taxa (docs/PEDIDO-BACKEND-TAXA-VEIO.md).
  level?: number;
  /** A taxa escolhida. Quem já estava na mina continua com a que valia quando entrou. */
  feePercent?: number;
  /** Minério da taxa a receber na próxima coleta; fica fora do vagonete. */
  fee?: OreAmount[];
}
/** Uma mina que o jogador pode ocupar. */
export interface AvailableVein {
  owner: WorldPlayer; mineNumber: number; oreType: OreType; remaining: number; capacity: number;
  /** Taxa do dono, em % do minério base; na mina ocupada, a fixada na ocupação. Ausente = servidor antigo. */
  feePercent?: number;
}
export type VeinSort = 'fee';
/** A mina que o jogador ocupa. `oreType` fica fixado na ocupação, mesmo que o dono troque a produção. */
export interface Vein extends AvailableVein {
  occupiedAtUtc: string;
  /** Quando a vaga termina se ele não minerar mais. */
  expiresAtUtc: string;
}
export interface Veins {
  serverTimeUtc: string; current: Vein | null; available: AvailableVein[];
  /** Só vem quando não há nenhuma mina que o jogador possa ocupar; o filtro de minério não muda isso. */
  abandonedMine: { oreType: OreType } | null;
}
/** `ownerId` = publicId do dono. `feePercent` = a taxa vista na tela; se a mina cobra outra, `VeinFeeChanged`. */
export interface OccupyVeinRequest { ownerId: string; mineNumber: number; feePercent?: number; }
export interface OccupyVeinResult { current: Vein; }
export interface MineVeinResult {
  /** Minerações feitas; menor que `times` quando o veio acaba antes. */
  mined: number;
  /** O veio acabou e a vaga foi liberada. */
  depleted: boolean;
  /** O que foi para o dono da mina. Ausente = servidor antigo. */
  fee?: OreAmount[];
  /** `drops` já vem sem a taxa: pode ser vazio quando o único minério foi para o dono. */
  drops: OreAmount[]; doubleDrops: number; xpGained: number; levelUp: boolean; player: Player;
  current: Vein | null; inventory: OreAmount[]; missions: Mission[]; dailyMissions: DailyMission[];
}

/** Códigos de erro do servidor (`{ code, message }`). */
export const SHARDS_ERROR_CODES = [
  'PlayerNotFound', 'MineNotFound', 'NotEnoughEnergy', 'CartEmpty', 'NoSkillPoints', 'SkillMaxLevel', 'InvalidSkill',
  'NotEnoughResources', 'NoMoreMines', 'MissionNotCompleted', 'MissionNotFound', 'InvalidTimes', 'ConcurrencyConflict',
  'MissionAlreadyClaimed', 'InvalidProduction', 'SameProduction', 'MineSlotsFull', 'CartUpgradeLocked', 'CartMaxLevel',
  'InvalidGem', 'InvalidStage', 'WorkshopLocked', 'DailyNotFound', 'DailyNotCompleted', 'DailyAlreadyClaimed',
  'ChestNotReady', 'ChestAlreadyClaimed', 'DepositNotFound', 'DepositNotRotatable', 'DepositExpired',
  'DepositDefenseBroken', 'DepositDepleted', 'TooManyOpenDeposits', 'NotEnoughExploreEnergy', 'InvalidAttack',
  'DepositDefenseActive', 'CartFull', 'SkillLocked', 'InvalidMineName',
  'InvalidPotion', 'PotionLocked', 'PotionNotOwned', 'PotionDailyLimit', 'EnergyFull',
  'InvalidCard', 'CardNotObtained', 'CardAlreadyClaimed',
  'IncursionNotFound', 'IncursionExpired', 'IncursionLocked', 'IncursionAlreadyDone', 'GolemBusy', 'InvalidSupplies',
  'IncursionNotRunning', 'IncursionNotFinished', 'GolemOverloaded',
  'InvalidNickname', 'NicknameTaken',
  'VeinNotFound', 'VeinOccupied', 'VeinRecovering', 'OwnVein', 'NoVein', 'AbandonedMineClosed',
  'InvalidVeinFee', 'VeinFeeChanged', 'VeinUpgradeLocked', 'VeinMaxLevel',
] as const;
export type ShardsErrorCode = (typeof SHARDS_ERROR_CODES)[number];

export interface ShardsState {
  serverTimeUtc: string; player: Player; skills: Skill[]; inventory: OreAmount[]; mines: MineState[];
  missions: Mission[]; nextMine: NextMine | null; productions: ProductionOption[]; mineSlots: MineSlots;
  cartUpgrades: MineCartUpgrade[];
  /** Ausentes = servidor antigo, sem taxa nem ampliação do veio. */
  veinUpgrades?: MineVeinUpgrade[];
  maxVeinFeePercent?: number;
  workshop: WorkshopRecipe[];
  /** Ausente = servidor antigo, sem poções. */
  potions?: PotionsState;
  daily: DailyState | null;          // null até resgatar a Missão 1
  ores: OreInfo[];
  /** Ausente = servidor antigo, sem a coleção. */
  collection?: CollectionEntry[];
  combat: Combat;
  deposits: DepositsState | null;    // null enquanto a skill Deposits está no nível 0 (e não há depósito já atacado)
  /** `null` até a skill Incursions; ausente = servidor antigo. */
  incursions?: IncursionsState | null;
  /** A mina de outro jogador que ele ocupa; ausente = servidor antigo, sem veios. */
  currentVein?: Vein | null;
}
export interface MineRequest { times?: number; }                       // body opcional
export interface MineResult {
  drops: OreAmount[]; doubleDrops: number; xpGained: number; levelUp: boolean; player: Player; missions: Mission[]; dailyMissions: DailyMission[];
  /**
   * Vagonete da mina depois da mineração (docs/PEDIDO-BACKEND-VAGONETE.md). Quando vem, os `drops` foram para o
   * vagonete e NÃO para o inventário; ausente = servidor antigo, que ainda grava direto no inventário.
   */
  cart?: MineState;
}
export interface CollectCartResult {
  collected: OreAmount[]; total: number;
  /** Taxa dos visitantes entregue junto; não entra em `collected` nem em `total`. */
  fee?: OreAmount[];
  cart: MineState; inventory: OreAmount[]; missions: Mission[]; dailyMissions: DailyMission[];
}
export interface SetProductionRequest { focus: OreType; }
export interface SetProductionResult { mine: MineState; collected: OreAmount[]; spent: OreAmount[]; inventory: OreAmount[]; missions: Mission[]; }
export interface RenameMineRequest { name: string | null; }             // null = volta ao padrão
/** `missions` ausente = servidor antigo, sem a missão `NameMine`. */
export interface RenameMineResult { mine: MineState; missions?: Mission[]; }
export interface UpgradeCartResult { mine: MineState; collected: OreAmount[]; spent: OreAmount[]; inventory: OreAmount[]; missions: Mission[]; }
export interface SetVeinFeeRequest { feePercent: number; }
export interface SetVeinFeeResult { mine: MineState; }
export interface UpgradeVeinResult { mine: MineState; spent: OreAmount[]; inventory: OreAmount[]; missions: Mission[]; }
export interface UnlockMineResult { mine: MineState; inventory: OreAmount[]; missions: Mission[]; }
export interface DistributeSkillRequest { skillType: SkillType; }
export interface DistributeSkillResult { skills: Skill[]; skillPoints: number; missions: Mission[]; }
export interface ClaimMissionResult { rewards: MissionReward; levelUp: boolean; player: Player; inventory: OreAmount[]; missions: Mission[]; }
export interface ShardsError { code: ShardsErrorCode | string; message: string; }
export interface AuthTokens { token: string; refreshToken: string; }
