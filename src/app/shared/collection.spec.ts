import { CollectionEntry, CollectionStage, ItemStage } from '../models/shards.model';
import { bestStage, canClaimStage, obtainedKeys } from './collection';

const stage = (s: ItemStage, obtained: boolean, claimed = false): CollectionStage => ({ stage: s, obtained, obtainedAtUtc: null, seen: false, claimed, reward: { xp: 1, ores: [] } });
const entry = (raw: boolean, polished: boolean, faceted: boolean): CollectionEntry => ({
  oreType: 'Ruby',
  stages: [stage('Raw', raw), stage('Polished', polished), stage('Faceted', faceted)],
});

describe('collection', () => {
  it('bestStage devolve o melhor acabamento obtido', () => {
    expect(bestStage(entry(false, false, false))).toBeNull();
    expect(bestStage(entry(true, false, false))).toBe('Raw');
    expect(bestStage(entry(true, true, false))).toBe('Polished');
    expect(bestStage(entry(false, false, true))).toBe('Faceted');
  });

  it('obtainedKeys lista só o que foi obtido', () => {
    expect(obtainedKeys([entry(true, false, true)])).toEqual(['Ruby-Raw', 'Ruby-Faceted']);
  });

  it('só há recompensa no que foi obtido e não resgatado', () => {
    expect(canClaimStage(stage('Raw', true))).toBeTrue();
    expect(canClaimStage(stage('Raw', true, true))).toBeFalse();
    expect(canClaimStage(stage('Raw', false))).toBeFalse();
  });
});
