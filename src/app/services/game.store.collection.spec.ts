import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CollectionEntry, CollectionStage, ItemStage } from '../models/shards.model';
import { AuthService } from './auth.service';
import { GameStore } from './game.store';

describe('GameStore: coleção', () => {
  let store: GameStore;
  let http: HttpTestingController;
  let user: string;

  const stage = (s: ItemStage, obtained: boolean, seen = false, claimed = false): CollectionStage =>
    ({ stage: s, obtained, obtainedAtUtc: null, seen, claimed, reward: { xp: 10, ores: [{ oreType: 'Quartz', quantity: 50 }] } });
  const ruby = (raw: boolean, polished = false, seen = false, claimed = false): CollectionEntry[] =>
    [{ oreType: 'Ruby', stages: [stage('Raw', raw, seen, claimed), stage('Polished', polished)] }];
  const settle = () => new Promise((r) => setTimeout(r));
  const flushState = async (collection?: CollectionEntry[]) => {
    http.expectOne('/api/Shards/state').flush({
      serverTimeUtc: new Date().toISOString(), player: null, skills: [], inventory: [], mines: [], missions: [], nextMine: null, productions: [], collection,
    });
    await settle();
  };
  const load = async (collection?: CollectionEntry[]) => {
    void store.load();
    await settle();
    await flushState(collection);
  };

  beforeEach(() => {
    user = 'teste';
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { userId: () => user } },
      ],
    });
    store = TestBed.inject(GameStore);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('carta nova avisa no acesso em que chega; no primeiro state só ganha o selo', async () => {
    await load(ruby(true));
    expect(store.notice()).toBeNull();
    expect([...store.newCards()]).toEqual(['Ruby']);
    await load(ruby(true, true));
    expect(store.notice()?.text).toBe('Carta nova: Rubi (polido)');
  });

  it('abrir a carta tira o selo na hora e grava no servidor', async () => {
    await load(ruby(true));
    void store.markCardSeen('Ruby');
    expect(store.newCards().size).toBe(0);
    await settle();
    http.expectOne('/api/Shards/collection/Ruby/seen').flush(ruby(true, false, true));
    await settle();
    expect(store.newCards().size).toBe(0);
    void store.markCardSeen('Ruby');
    await settle(); // já vista: não chama de novo (http.verify)
  });

  it('falha ao marcar como vista não avisa o jogador', async () => {
    await load(ruby(true));
    void store.markCardSeen('Ruby');
    await settle();
    http.expectOne('/api/Shards/collection/Ruby/seen').flush(null, { status: 500, statusText: 'erro' });
    await settle();
    expect(store.notice()).toBeNull();
  });

  it('resgatar aplica a resposta, avisa e baixa as pendências', async () => {
    await load(ruby(true, false, true));
    expect(store.cardRewards()).toBe(1);
    expect(store.progressBadge()).toBe(1);
    expect(store.missionsBadge()).toBe(0);
    void store.claimCard('Ruby', 'Raw');
    await settle();
    const done = ruby(true, false, true, true);
    http.expectOne('/api/Shards/collection/Ruby/Raw/claim').flush({
      rewards: { xp: 10, ores: [{ oreType: 'Quartz', quantity: 50 }] }, levelUp: false, player: null, inventory: [{ oreType: 'Quartz', quantity: 50 }], collection: done,
    });
    await settle();
    await flushState(done);
    expect(store.progressBadge()).toBe(0);
    expect(store.notice()?.text).toBe('Recompensa da carta: 10 XP + 50 Quartzo.');
  });

  it('recompensa já resgatada em outro aparelho: avisa e refaz o state', async () => {
    await load(ruby(true));
    void store.claimCard('Ruby', 'Raw');
    await settle();
    http.expectOne('/api/Shards/collection/Ruby/Raw/claim').flush({ code: 'CardAlreadyClaimed', message: '' }, { status: 400, statusText: 'erro' });
    await settle();
    await flushState(ruby(true, false, true, true));
    expect(store.notice()?.text).toBe('A recompensa desta carta já foi resgatada.');
    expect(store.cardRewards()).toBe(0);
  });

  it('trocar de conta não compara com a coleção da conta anterior', async () => {
    await load(ruby(false));
    user = 'outro';
    await load(ruby(true));
    expect(store.notice()).toBeNull();
  });

  it('servidor antigo: sem coleção', async () => {
    await load();
    expect(store.collection()).toBeNull();
    expect(store.newCards().size).toBe(0);
  });

  it('a diária refaz o state e junta a carta nova ao aviso do resgate', async () => {
    await load(ruby(false));
    void store.claimDaily('Login');
    await settle();
    http.expectOne((r) => r.method === 'POST').flush({
      rewards: { xp: 1, ores: [] }, levelUp: false, player: null, inventory: [], daily: { missions: [], streak: { days: 0, cycleDays: 7 } },
    });
    await settle();
    await flushState(ruby(true));
    expect(store.notice()?.text).toBe('Recompensa do dia resgatada. · Carta nova: Rubi (bruto)');
  });
});
