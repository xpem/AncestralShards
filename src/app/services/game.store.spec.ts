import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AttackResult, AvailableVein, Deposit, MineVeinResult, Vein, Veins, DepositsState, DailyMission, DailyState, IncursionsState, IncursionStatus, Mission, Player } from '../models/shards.model';
import { GameStore } from './game.store';

const reward = { xp: 1, ores: [] };
const mission = (type: Mission['type'], status: Mission['status']): Mission =>
  ({ type, name: type, description: '', status, progress: 0, goal: 1, reward });
const daily = (type: DailyMission['type'], status: DailyMission['status']): DailyMission =>
  ({ type, name: type, description: '', status, progress: 0, goal: 1, reward });

function dailyState(missions: DailyMission[], chestCanClaim = false): DailyState {
  return {
    day: '2026-10-21', resetsAtUtc: '2026-10-22T03:00:00Z', missions,
    chest: { claimed: false, canClaim: chestCanClaim, reward }, streak: { days: 0, cycleDays: 7 },
  };
}

describe('GameStore', () => {
  let store: GameStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(GameStore);
  });

  it('mergeMissions remove as Claimed e avisa quando passa a Completed', () => {
    store.missions.set([mission('FirstPickaxe', 'Active'), mission('Specialization', 'Active')]);
    const name = store.mergeMissions([mission('FirstPickaxe', 'Completed')]);
    expect(name).toBe('FirstPickaxe');
    store.mergeMissions([mission('FirstPickaxe', 'Claimed'), mission('FirstGem', 'Active')]);
    expect(store.missions().map((m) => m.type)).toEqual(['Specialization', 'FirstGem']);
  });

  it('mergeDaily mantém as Claimed', () => {
    store.daily.set(dailyState([daily('Login', 'Completed'), daily('Energy', 'Active')]));
    store.mergeDaily([daily('Login', 'Claimed')]);
    expect(store.daily()!.missions.map((m) => m.status)).toEqual(['Claimed', 'Active']);
  });

  it('mergeDaily ignora quando não há diárias', () => {
    expect(store.mergeDaily([daily('Login', 'Completed')])).toBeNull();
    expect(store.daily()).toBeNull();
  });

  it('progressBadge soma diárias a resgatar e o baú pronto', () => {
    store.daily.set(dailyState([daily('Login', 'Completed'), daily('Energy', 'Active')], true));
    expect(store.progressBadge()).toBe(2);
  });

  // ---- Depósitos / exploração ----

  const player = (over: Partial<Player> = {}): Player => ({
    level: 1, experience: 0, experienceToNextLevel: 10, skillPoints: 0,
    energy: 100, maxEnergy: 100, secondsPerEnergy: 216, nextEnergyAtUtc: null,
    exploreEnergy: 10, exploreMaxEnergy: 72, exploreSecondsPerEnergy: 1200, nextExploreEnergyAtUtc: null, ...over,
  });
  const deposit = (over: Partial<Deposit> = {}): Deposit => ({
    id: 1, slot: 1, oreType: 'Ruby', rarity: 1, tier: 'Light', element: 'Root', defenseCurrent: 100, defenseMax: 100, stockRemaining: 50, stockMax: 50,
    status: 'Sealed', canRotate: true, canAttack: true, canMine: false, counterRatio: 0.05, expiresAtUtc: null, unitsPerEnergy: 4, xpPerEnergy: 1, ...over,
  });
  const block = (items: Deposit[], over: Partial<DepositsState> = {}): DepositsState => ({
    weekStart: '2026-11-09', resetsAtUtc: '2026-11-16T03:00:00Z', openCount: 0, maxOpen: 3, unlockedTier: 1, maxTier: 3,
    rerolls: { used: 0, freeLeft: 1, nextCost: null, canAfford: true }, items, ...over,
  });

  it('potionWaste desconta o que cabe em cada barra', () => {
    store.player.set(player({ energy: 80, exploreEnergy: 60 }));
    const potion = { type: 'Ancestral' as const, level: 3, energy: 75, exploreEnergy: 36, cost: [], quantity: 1, skillAllows: true, canAfford: false };
    expect(store.potionWaste(potion)).toEqual({ energy: 55, explore: 24 });
    store.player.set(player({ energy: 0, exploreEnergy: 0 }));
    expect(store.potionWaste(potion)).toEqual({ energy: 0, explore: 0 });
  });

  it('usePotion envia antes as minerações na fila', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.player.set(player());
    store.mines.set([{ mineNumber: 1, production: 'Quartz', cartLevel: 0, cartCapacity: 100, cartAmount: 0, cartFullAtUtc: null, oresPerMinute: 0, asOfMs: Date.now() }]);
    store.mine(1, 1);
    void store.usePotion('Mining');
    await new Promise((r) => setTimeout(r));
    http.expectNone('/api/Shards/potions/Mining/use');
    http.expectOne('/api/Shards/mines/1/mine').flush({ drops: [], doubleDrops: 0, xpGained: 0, levelUp: false, player: player({ energy: 99 }), missions: [], dailyMissions: [] });
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/potions/Mining/use');
  });

  it('pontos de habilidade contam na aba Habilidades, não na Progresso', () => {
    store.player.set(player({ skillPoints: 3 }));
    expect(store.skillsBadge()).toBe(3);
    expect(store.progressBadge()).toBe(0);
  });

  it('goToSkills abre a aba de habilidades', () => {
    store.goToSkills();
    expect(store.tab()).toBe('skills');
  });

  it('goToGems abre a Oficina nas gemas, mesmo com as poções abertas antes', () => {
    store.workshopView.set('potions');
    store.goToGems();
    expect(store.tab()).toBe('workshop');
    expect(store.workshopView()).toBe('gems');
  });

  it('skill() acha a skill pelo tipo e traz o pré-requisito do servidor', () => {
    store.skills.set([
      { type: 'Workshop', level: 0, maxLevel: 2, nextRequirement: { minPlayerLevel: 10, requiresSkill: null, requiresSkillLevel: 0, met: true } },
      { type: 'Deposits', level: 0, maxLevel: 3, nextRequirement: { minPlayerLevel: 14, requiresSkill: 'Workshop', requiresSkillLevel: 1, met: false } },
    ]);
    expect(store.skill('Deposits')?.nextRequirement?.met).toBe(false);
    expect(store.skill('MineSlots')).toBeUndefined();
  });

  it('distributeSkill com SkillLocked avisa e refaz o state (o ponto não foi gasto)', async () => {
    const http = TestBed.inject(HttpTestingController);
    const done = store.distributeSkill('Deposits');
    await Promise.resolve();
    http.expectOne('/api/Shards/skills/distribute').flush({ code: 'SkillLocked', message: 'x' }, { status: 400, statusText: 'Bad Request' });
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/state').flush(stateStub());
    expect(await done).toBeNull();
    expect(store.notice()?.kind).toBe('error');
    expect(store.notice()?.text).toContain('não foi gasto');
  });

  it('exploreLive regenera como a energia normal e trava no máximo', () => {
    const now = Date.parse('2026-11-13T12:00:00Z');
    setNow(store, now);
    store.player.set(player({ exploreEnergy: 10, nextExploreEnergyAtUtc: '2026-11-13T12:00:00Z' }));
    expect(store.exploreLive()).toEqual({ energy: 11, nextAtMs: now + 1200_000 });

    setNow(store, now + 3 * 1200_000);
    expect(store.exploreLive()!.energy).toBe(14);

    setNow(store, now + 1000 * 1200_000);
    expect(store.exploreLive()).toEqual({ energy: 72, nextAtMs: null });
  });

  it('elementMultiplier lê a matriz do servidor e vale 1 para par ausente', () => {
    store.combat.set({ energyPerCounterPoint: 3, effectiveness: [{ attacker: 'Root', defender: 'Heart', multiplier: 1.5 }] });
    expect(store.elementMultiplier('Root', 'Heart')).toBe(1.5);
    expect(store.elementMultiplier('Heart', 'Root')).toBe(1);
    expect(store.elementMultiplier('Root', 'Root')).toBe(1);
  });

  it('gemAttackBonus usa o nível da skill e o bônus por nível do servidor', () => {
    expect(store.gemAttackBonus()).toBe(0);
    store.skills.set([{ type: 'GemAttack', level: 5, maxLevel: 10, nextRequirement: null }]);
    store.combat.set({ energyPerCounterPoint: 3, effectiveness: [], gemAttackBonusPerLevel: 0.02 });
    expect(store.gemAttackBonus()).toBeCloseTo(0.1);
    store.combat.set({ energyPerCounterPoint: 3, effectiveness: [] });
    expect(store.gemAttackBonus()).toBe(0);
  });

  it('recarrega uma vez quando a defesa de um depósito regenera', () => {
    const load = spyOn(store, 'load').and.resolveTo();
    const check = () => (store as unknown as { checkRollovers(): void }).checkRollovers();
    const at = (ms: number) => [deposit({ nextDefenseRegenAtUtc: new Date(Date.now() + ms).toISOString() })];
    const far = { resetsAtUtc: new Date(Date.now() + 86_400_000).toISOString() };

    store.deposits.set(block(at(3_600_000), far));
    check();
    expect(load).not.toHaveBeenCalled();
    store.deposits.set(block(at(-1000), far));
    check();
    check();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('golem: consulta o servidor quando ele deveria ter voltado e insiste só depois de um intervalo', () => {
    const load = spyOn(store, 'load').and.resolveTo();
    const check = () => (store as unknown as { checkRollovers(): void }).checkRollovers();
    const end = Date.parse('2026-12-27T12:00:00Z');
    const golem = (status: IncursionStatus): IncursionsState => ({
      resetsAtUtc: '2026-12-28T03:00:00Z', quartzPerCounterPoint: 20, capacity: 20, activeId: 1,
      items: [{
        id: 1, route: 1, name: 'Light', status, skillAllows: true, canSend: false, chamberMinutes: 80, fuelPerChamber: 70, counterRatio: 0.05, xpPerChamber: 5,
        sentAtUtc: '2026-12-27T08:00:00Z', endsAtUtc: new Date(end).toISOString(), endReason: null, chambers: [],
      }],
    });

    store.incursions.set(golem('Running'));
    setNow(store, end - 1000);
    check();
    expect(load).not.toHaveBeenCalled();
    setNow(store, end + 1000);
    check();
    check();
    expect(load).toHaveBeenCalledTimes(1);
    setNow(store, end + 60_000);
    check();
    expect(load).withContext('a resposta não veio: tenta de novo').toHaveBeenCalledTimes(2);

    store.incursions.set(golem('Finished'));
    setNow(store, end + 600_000);
    check();
    expect(load).toHaveBeenCalledTimes(2);
    expect(store.incursionsBadge()).toBe(1);
  });

  it('depositsBadge conta os prontos para extrair', () => {
    store.deposits.set(block([deposit({ id: 1, canMine: true }), deposit({ id: 2 })]));
    expect(store.depositsBadge()).toBe(1);
    store.deposits.set(null);
    expect(store.depositsBadge()).toBe(0);
  });

  it('ataque: aplica player, inventário por estágio (e o bruto derivado), depósitos e missões da resposta', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.missions.set([mission('FirstAttack', 'Active')]);

    const done = store.attackDeposit(1, { attackers: [{ ore: 'Ruby', stage: 'Faceted', quantity: 4 }] });
    await Promise.resolve();
    const req = http.expectOne('/api/Shards/deposits/1/attack');
    expect(req.request.body.preview).toBe(false);
    const res: Partial<AttackResult> = {
      preview: false, canConfirm: true, blocker: null, broken: true, damageDealt: 100, energyCost: 0,
      inventory: { items: [{ oreType: 'Quartz', stage: 'Raw', quantity: 7 }, { oreType: 'Ruby', stage: 'Faceted', quantity: 6 }] },
      player: player({ exploreEnergy: 5 }),
      deposits: block([deposit({ status: 'Open', defenseCurrent: 0, canAttack: false, canMine: true })], { openCount: 1 }),
      deposit: deposit({ status: 'Open', defenseCurrent: 0 }),
      missions: [mission('FirstAttack', 'Completed')],
    };
    req.flush(res);
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/state').flush({ ...stateStub(player({ exploreEnergy: 5 })), deposits: res.deposits });
    await done;

    expect(store.inventory()).toEqual([{ oreType: 'Quartz', quantity: 7 }]);
    expect(store.fullInventory().length).toBe(2);
    expect(store.player()!.exploreEnergy).toBe(5);
    expect(store.deposits()!.openCount).toBe(1);
    expect(store.missions()[0].status).toBe('Completed');
    expect(store.depositsBadge()).toBe(1);
    expect(store.attackResult()?.damageDealt).toBe(100);
  });

  function stateStub(me: Player = player()) {
    return {
      serverTimeUtc: '2026-11-13T12:00:00Z', player: me, skills: [], inventory: [{ oreType: 'Quartz', quantity: 7 }], mines: [],
      missions: [mission('FirstAttack', 'Completed')], nextMine: null, productions: [], mineSlots: { used: 0, total: 1 }, cartUpgrades: [], workshop: [],
      ores: [], combat: { effectiveness: [], energyPerCounterPoint: 3 }, daily: null, deposits: null,
    };
  }

  it('extração: atualiza só as linhas Raw do inventário completo e mantém as lapidadas', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.ores.set((['Quartz', 'Ruby', 'Sapphire', 'Emerald', 'Amethyst'] as const).map((oreType) => ({ oreType, kind: 'Gem', element: 'Heart', craftable: true, attack: [], defense: [] })));
    store.fullInventory.set([
      { oreType: 'Quartz', stage: 'Raw', quantity: 1 },
      { oreType: 'Ruby', stage: 'Faceted', quantity: 2 },
    ]);
    const done = store.mineDeposit(1, 10);
    await Promise.resolve();
    const req = http.expectOne('/api/Shards/deposits/1/mine');
    expect(req.request.body).toEqual({ times: 10 });   // `times` são PONTOS de energia de exploração
    req.flush({
      units: 10, drops: [{ oreType: 'Amethyst', quantity: 10 }], xpGained: 10, levelUp: false, energyCost: 10, depleted: false,
      deposit: deposit({ status: 'Open', defenseCurrent: 0, canMine: true }), inventory: [{ oreType: 'Quartz', quantity: 1 }, { oreType: 'Amethyst', quantity: 10 }],
      player: player(), deposits: block([]), missions: [],
    });
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/state').flush(stateStub());
    await done;

    expect(store.fullInventory().map((i) => `${i.oreType}:${i.stage}:${i.quantity}`)).toEqual(['Quartz:Raw:1', 'Ruby:Faceted:2', 'Amethyst:Raw:10']);
  });

  // ---- Mineração → vagonete ----

  const NOW = Date.parse('2026-11-13T12:00:00Z');
  const cartMine = (cartAmount: number) => ({
    mineNumber: 1, production: 'Quartz' as const, cartLevel: 0, cartCapacity: 100, cartAmount, cartFullAtUtc: null, oresPerMinute: 0, asOfMs: NOW,
  });
  const mineResponse = (cart?: ReturnType<typeof cartMine>) => ({
    drops: [{ oreType: 'Quartz', quantity: 10 }], doubleDrops: 0, xpGained: 10, levelUp: false, player: player({ energy: 90 }), missions: [], dailyMissions: [],
    ...(cart ? { cart: { ...cart, asOfMs: undefined } } : {}),
  });

  it('minerar só aceita o que cabe no vagonete e recusa com ele cheio', () => {
    setNow(store, NOW);
    store.player.set(player());
    store.mines.set([cartMine(95)]);
    expect(store.mine(1, 10)).toBe(5);
    expect(store.mine(1, 10)).toBe(0);
    expect(store.notice()?.text).toBe('O vagonete está cheio. Colete antes de minerar.');
  });

  it('com `cart` na resposta, os drops vão para o vagonete e não para o inventário', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.inventory.set([{ oreType: 'Quartz', quantity: 7 }]);
    store.mines.set([cartMine(0)]);
    store.mine(1, 10);
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/mines/1/mine').flush(mineResponse(cartMine(10)));
    await new Promise((r) => setTimeout(r));

    expect(store.inventory()).toEqual([{ oreType: 'Quartz', quantity: 7 }]);
    expect(store.cartNow(store.mines()[0])).toBe(10);
    expect(store.lastMine()?.toCart).toBe(true);
    expect(store.notice()?.text).toBe('10× minerado: +10 Quartzo (no vagonete) · +10 XP');
  });

  it('servidor antigo (sem `cart`) continua somando ao inventário', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.inventory.set([{ oreType: 'Quartz', quantity: 7 }]);
    store.mines.set([cartMine(0)]);
    store.mine(1, 10);
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/mines/1/mine').flush(mineResponse());
    await new Promise((r) => setTimeout(r));

    expect(store.inventory()).toEqual([{ oreType: 'Quartz', quantity: 17 }]);
    expect(store.lastMine()?.toCart).toBe(false);
  });

  it('renomear aplica a mina da resposta, sem refazer o state', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.mines.set([{ ...cartMine(12), name: null }]);
    const done = store.renameMine(1, 'Toca do Rubi');
    await Promise.resolve();
    const req = http.expectOne('/api/Shards/mines/1/rename');
    expect(req.request.body).toEqual({ name: 'Toca do Rubi' });
    req.flush({ mine: { ...cartMine(12), asOfMs: undefined, name: 'Toca do Rubi' } });
    await done;

    expect(store.mines()[0].name).toBe('Toca do Rubi');
    expect(store.cartNow(store.mines()[0])).toBe(12);
    expect(store.notice()?.text).toBe('Mina 1 agora se chama Toca do Rubi.');
    http.expectNone('/api/Shards/state');
  });

  it('renomear conclui a missão que veio na resposta', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.mines.set([{ ...cartMine(0), name: null }]);
    const done = store.renameMine(1, 'Toca');
    await Promise.resolve();
    const mission = { type: 'NameMine', name: 'Batismo', description: '', status: 'Completed', progress: 1, goal: 1, reward: { xp: 10, ores: [] } };
    http.expectOne('/api/Shards/mines/1/rename').flush({ mine: { ...cartMine(0), asOfMs: undefined, name: 'Toca' }, missions: [mission] });
    await done;

    expect(store.missions().map((m) => m.type)).toEqual(['NameMine']);
    expect(store.notice()?.text).toBe('Missão concluída: Batismo');
  });

  it('renomear com InvalidMineName avisa e mantém o nome', async () => {
    const http = TestBed.inject(HttpTestingController);
    const done = store.renameMine(1, 'x');
    await Promise.resolve();
    http.expectOne('/api/Shards/mines/1/rename').flush({ code: 'InvalidMineName', message: 'x' }, { status: 400, statusText: 'Bad Request' });
    await new Promise((r) => setTimeout(r));
    http.expectOne('/api/Shards/state').flush({ ...stateStub(), mines: [{ ...cartMine(0), name: 'Antigo' }] });
    expect(await done).toBeNull();
    expect(store.notice()?.kind).toBe('error');
    expect(store.mines()[0].name).toBe('Antigo');
  });

  // ---- Veios ----

  const owner = { publicId: 'dono', name: 'Toca do Rubi', level: 9, isBot: false };
  const available = (over: Partial<AvailableVein> = {}): AvailableVein => ({ owner, mineNumber: 2, oreType: 'Ruby', remaining: 300, capacity: 300, ...over });
  const vein = (remaining: number): Vein => ({ ...available({ remaining }), occupiedAtUtc: '2026-11-13T11:00:00Z', expiresAtUtc: '2026-11-16T12:00:00Z' });
  const veinsList = (over: Partial<Veins> = {}): Veins => ({ serverTimeUtc: '2026-11-13T12:00:00Z', current: null, available: [available()], abandonedMine: null, ...over });
  const veinMined = (over: Partial<MineVeinResult> = {}): MineVeinResult => ({
    mined: 10, depleted: false, drops: [{ oreType: 'Ruby', quantity: 10 }], doubleDrops: 0, xpGained: 30, levelUp: false, player: player({ energy: 90 }),
    current: vein(290), inventory: [{ oreType: 'Ruby', quantity: 10 }], missions: [], dailyMissions: [], ...over,
  });
  const wait = () => new Promise((r) => setTimeout(r));

  it('veio: minerar envia só o que cabe e aplica a resposta', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.currentVein.set(vein(12));
    expect(store.mineVein(10)).toBe(10);
    expect(store.veinLeft()).toBe(2);
    expect(store.mineVein(10)).toBe(2);
    await wait();
    const req = http.expectOne('/api/Shards/veins/mine');
    expect(req.request.body).toEqual({ times: 12 });
    req.flush(veinMined({ mined: 12, depleted: true, current: null }));
    await wait();
    http.expectOne('/api/Shards/veins').flush(veinsList());
    await wait();

    expect(store.inventory()).toEqual([{ oreType: 'Ruby', quantity: 10 }]);
    expect(store.currentVein()).toBeNull();
    expect(store.busy()).toBe(false);
    expect(store.notice()?.text).toContain('O veio acabou');
    expect(store.veins()?.available.length).toBe(1);
  });

  it('veio esgotado antes do previsto: o resto da fila não é enviado e a energia volta', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player({ energy: 150, maxEnergy: 150 }));
    store.currentVein.set(vein(300));
    store.mineVein(150);
    await wait();
    http.expectOne('/api/Shards/veins/mine').flush(veinMined({ mined: 40, depleted: true, current: null, player: player({ energy: 110, maxEnergy: 150 }) }));
    await wait();
    http.expectNone('/api/Shards/veins/mine');
    expect(store.availableEnergy()).toBe(110);
    expect(store.lastMine()?.times).toBe(40);
  });

  it('veio: sem vaga, avisa, refaz o state e recarrega a lista', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.currentVein.set(vein(300));
    store.mineVein(10);
    await wait();
    http.expectOne('/api/Shards/veins/mine').flush({ code: 'NoVein', message: 'x' }, { status: 400, statusText: 'Bad Request' });
    await wait();
    http.expectOne('/api/Shards/veins').flush(veinsList());
    http.expectOne('/api/Shards/state').flush({ ...stateStub(), currentVein: null });
    await wait();
    expect(store.notice()?.kind).toBe('error');
    expect(store.currentVein()).toBeNull();
    expect(store.hasVeins()).toBe(true);
    expect(store.availableEnergy()).toBe(100);
  });

  it('servidor antigo (sem `currentVein`) mantém a mineração na própria mina', async () => {
    const http = TestBed.inject(HttpTestingController);
    void store.load();
    await wait();
    http.expectOne('/api/Shards/state').flush(stateStub());
    await wait();
    expect(store.hasVeins()).toBe(false);
  });

  it('ocupar envia antes as minerações da mina antiga', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.currentVein.set(vein(300));
    store.mineVein(10);
    const done = store.occupyVein(available({ mineNumber: 1 }));
    await wait();
    http.expectNone('/api/Shards/veins/occupy');
    http.expectOne('/api/Shards/veins/mine').flush(veinMined());
    await wait();
    const req = http.expectOne('/api/Shards/veins/occupy');
    expect(req.request.body).toEqual({ ownerId: 'dono', mineNumber: 1 });
    req.flush({ current: { ...vein(300), mineNumber: 1 } });
    expect(await done).not.toBeNull();
    expect(store.currentVein()?.mineNumber).toBe(1);
    expect(store.notice()?.text).toBe('Você agora minera na Mina 1 de Toca do Rubi.');
  });

  it('mina tomada por outro: mantém a atual e recarrega a lista', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.currentVein.set(vein(300));
    const done = store.occupyVein(available({ mineNumber: 1 }));
    await wait();
    http.expectOne('/api/Shards/veins/occupy').flush({ code: 'VeinOccupied', message: 'x' }, { status: 400, statusText: 'Bad Request' });
    await wait();
    http.expectOne('/api/Shards/state').flush({ ...stateStub(), currentVein: vein(300) });
    expect(await done).toBeNull();
    http.expectOne('/api/Shards/veins');
    expect(store.currentVein()?.mineNumber).toBe(2);
    expect(store.notice()?.text).toContain('chegou primeiro');
  });

  it('mina abandonada usa a própria rota', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    store.mineAbandoned(10);
    await wait();
    http.expectOne('/api/Shards/veins/abandoned/mine').flush(veinMined({ current: null }));
    await wait();
    expect(store.lastMine()?.times).toBe(10);
    expect(store.currentVein()).toBeNull();
  });

  it('trocar o filtro descarta a resposta da consulta anterior', async () => {
    const http = TestBed.inject(HttpTestingController);
    void store.loadVeins();
    void store.filterVeins('Ruby');
    http.expectOne('/api/Shards/veins?oreType=Ruby').flush(veinsList({ available: [] }));
    http.expectOne('/api/Shards/veins').flush(veinsList());
    await wait();
    expect(store.veins()?.available).toEqual([]);
  });

  // ---- Taxa e ampliação do veio ----

  it('ocupar envia a taxa vista na tela, e o resumo mostra o que foi para o dono', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.player.set(player());
    const done = store.occupyVein(available({ feePercent: 10 }));
    await wait();
    const req = http.expectOne('/api/Shards/veins/occupy');
    expect(req.request.body).toEqual({ ownerId: 'dono', mineNumber: 2, feePercent: 10 });
    req.flush({ current: { ...vein(300), feePercent: 10 } });
    await done;

    store.mineVein(10);
    await wait();
    http.expectOne('/api/Shards/veins/mine').flush(veinMined({ drops: [{ oreType: 'Ruby', quantity: 9 }], fee: [{ oreType: 'Ruby', quantity: 1 }] }));
    await wait();
    expect(store.notice()?.text).toContain('+9 Rubi · taxa do dono: 1 Rubi');
  });

  it('taxa mudou antes de ocupar: avisa, não entra e recarrega a lista', async () => {
    const http = TestBed.inject(HttpTestingController);
    const done = store.occupyVein(available({ feePercent: 0 }));
    await wait();
    http.expectOne('/api/Shards/veins/occupy').flush({ code: 'VeinFeeChanged', message: 'x' }, { status: 400, statusText: 'Bad Request' });
    await wait();
    http.expectOne('/api/Shards/state').flush({ ...stateStub(), currentVein: null });
    expect(await done).toBeNull();
    http.expectOne('/api/Shards/veins').flush(veinsList({ available: [available({ feePercent: 10 })] }));
    await wait();
    expect(store.currentVein()).toBeNull();
    expect(store.notice()?.text).toContain('mudou a taxa');
    expect(store.veins()?.available[0].feePercent).toBe(10);
  });

  it('ordenar por taxa pede a ordem ao servidor e mantém o filtro', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.veinFilter.set('Ruby');
    void store.sortVeins('fee');
    http.expectOne('/api/Shards/veins?oreType=Ruby&sort=fee').flush(veinsList());
    await wait();
    expect(store.veinSort()).toBe('fee');
  });

  it('coletar só a taxa não fala em vagonete', async () => {
    const http = TestBed.inject(HttpTestingController);
    const done = store.collectCart(1);
    await wait();
    http.expectOne('/api/Shards/mines/1/collect-cart').flush({
      collected: [], total: 0, fee: [{ oreType: 'Ruby', quantity: 4 }], cart: cartMine(0), inventory: [{ oreType: 'Ruby', quantity: 4 }], missions: [], dailyMissions: [],
    });
    await wait();
    http.expectOne('/api/Shards/state').flush(stateStub());
    await done;
    expect(store.notice()?.text).toBe('Taxa recebida: 4 Rubi.');
  });

  it('definir a taxa aplica a mina da resposta sem refazer o state', async () => {
    const http = TestBed.inject(HttpTestingController);
    setNow(store, NOW);
    store.mines.set([{ ...cartMine(0), asOfMs: NOW }]);
    const done = store.setVeinFee(1, 7);
    await wait();
    const req = http.expectOne('/api/Shards/mines/1/vein-fee');
    expect(req.request.body).toEqual({ feePercent: 7 });
    req.flush({ mine: { ...cartMine(0), vein: { remaining: 300, capacity: 300, occupant: null, level: 0, feePercent: 7, fee: [] } } });
    expect(await done).not.toBeNull();
    http.expectNone('/api/Shards/state');
    expect(store.mines()[0].vein?.feePercent).toBe(7);
  });

  it('na virada da semana reconsulta o state uma vez', async () => {
    const http = TestBed.inject(HttpTestingController);
    store.deposits.set(block([deposit()], { resetsAtUtc: '2026-11-16T03:00:00Z' }));
    setNow(store, Date.parse('2026-11-16T03:00:01Z'));
    (store as unknown as { checkRollovers(): void }).checkRollovers();
    (store as unknown as { checkRollovers(): void }).checkRollovers();
    await new Promise((r) => setTimeout(r));
    const calls = http.match('/api/Shards/state');
    expect(calls.length).toBe(1);
    calls[0].flush(stateStub());
    await new Promise((r) => setTimeout(r));
    expect(http.match('/api/Shards/state').length).toBe(0);
  });
});

/** Fixa o relógio da store (o `nowMs` soma o `tick` e o desvio do servidor). */
function setNow(store: GameStore, ms: number): void {
  const s = store as unknown as { tick: { set(v: number): void }; offsetMs: { set(v: number): void } };
  s.tick.set(ms);
  s.offsetMs.set(0);
}
