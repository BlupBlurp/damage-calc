import {Generations} from '../data';
import {ABILITIES} from '../data/abilities';
import {ITEMS} from '../data/items';
import {MOVES} from '../data/moves';
import {SPECIES} from '../data/species';
import {toID} from '../util';
import {inGen} from './helper';

describe('Relumi', () => {
  describe('dex overrides', () => {
    const originalSpecies = SPECIES[9];
    const originalRBY = SPECIES[1];
    const originalMoves = MOVES[9];
    const originalAbilities = ABILITIES[9];
    const originalItems = ITEMS[9];

    afterEach(() => {
      SPECIES[9] = originalSpecies;
      SPECIES[1] = originalRBY;
      MOVES[9] = originalMoves;
      ABILITIES[9] = originalAbilities;
      ITEMS[9] = originalItems;
    });

    test('runtime replacements are used by lookups', () => {
      SPECIES[9] = {
        ...originalSpecies,
        Testmon: {
          types: ['Fire'],
          bs: {hp: 100, at: 150, df: 100, sa: 100, sd: 100, sp: 100},
          weightkg: 100,
        },
      };
      MOVES[9] = {
        ...originalMoves,
        'Test Claw': {
          bp: 70,
          type: 'Normal',
          category: 'Physical',
          makesContact: true,
          isSlicing: true,
        },
      };
      ABILITIES[9] = [...originalAbilities, 'Test Ability'];
      ITEMS[9] = [...originalItems, 'Test Item'];

      const gen = Generations.get(9);
      expect(gen.species.get(toID('Testmon'))!.baseStats).toEqual({
        hp: 100, atk: 150, def: 100, spa: 100, spd: 100, spe: 100,
      });
      expect(gen.moves.get(toID('Test Claw'))!.flags).toEqual({contact: 1, slicing: 1});
      expect(gen.abilities.get(toID('Test Ability'))!.name).toBe('Test Ability');
      expect(gen.items.get(toID('Test Item'))!.name).toBe('Test Item');
    });

    test('runtime replacements keep gen 0/1 stat mapping', () => {
      SPECIES[1] = {...originalRBY};
      expect(Generations.get(1).species.get(toID('Abra'))!.baseStats).toEqual({
        hp: 25, atk: 20, def: 15, spa: 105, spd: 105, spe: 90,
      });
    });
  });

  inGen(9, ({calculate, Pokemon, Move, Field}) => {
    test('Toxic Boost is 2x instead of 1.5x', () => {
      const defender = Pokemon('Blissey');
      const neutral = calculate(
        Pokemon('Zangoose', {ability: 'Immunity', status: 'tox'}), defender, Move('Return')
      ).range()[1];
      const vanilla = calculate(
        Pokemon('Zangoose', {ability: 'Toxic Boost', status: 'tox'}), defender, Move('Return')
      ).range()[1];
      const relumi = calculate(
        Pokemon('Zangoose', {ability: 'Toxic Boost', status: 'tox'}),
        defender,
        Move('Return'),
        Field({isRelumi: true})
      ).range()[1];

      expect(vanilla / neutral).toBeCloseTo(1.5, 1);
      expect(relumi / neutral).toBeCloseTo(2, 1);
    });

    test('Iron Fist is 1.5x instead of 1.2x', () => {
      const defender = Pokemon('Blissey');
      const neutral = calculate(
        Pokemon('Conkeldurr', {ability: 'Guts'}), defender, Move('Drain Punch')
      ).range()[1];
      const vanilla = calculate(
        Pokemon('Conkeldurr', {ability: 'Iron Fist'}), defender, Move('Drain Punch')
      ).range()[1];
      const relumi = calculate(
        Pokemon('Conkeldurr', {ability: 'Iron Fist'}),
        defender,
        Move('Drain Punch'),
        Field({isRelumi: true})
      ).range()[1];

      expect(vanilla / neutral).toBeCloseTo(1.2, 1);
      expect(relumi / neutral).toBeCloseTo(1.5, 1);
    });

    test('Gale Wings gives Flying moves +1 priority below full HP', () => {
      const attacker = Pokemon('Talonflame', {ability: 'Gale Wings', curHP: 1});
      const defender = Pokemon('Garchomp');
      const move = Move('Brave Bird');

      expect(calculate(attacker, defender, move, Field({terrain: 'Psychic'})).range()[1])
        .toBeGreaterThan(0);
      const relumi = calculate(
        attacker, defender, move, Field({terrain: 'Psychic', isRelumi: true})
      );
      expect(relumi.range()[1]).toBe(0);
    });

    test('Sharpness boosts slicing moves', () => {
      const defender = Pokemon('Garchomp');
      const slicing = Move('Shadow Claw', {overrides: {flags: {contact: 1, slicing: 1}}});
      const plain = Move('Shadow Claw', {overrides: {flags: {contact: 1}}});
      const boosted = calculate(
        Pokemon('Absol', {ability: 'Sharpness'}), defender, slicing
      ).range()[1];
      const neutral = calculate(
        Pokemon('Absol', {ability: 'Super Luck'}), defender, plain
      ).range()[1];

      expect(boosted / neutral).toBeCloseTo(1.5, 1);
    });

    test('Mega Launcher boosts pulse moves', () => {
      const defender = Pokemon('Blissey');
      const pulse = Move('Flash Cannon', {overrides: {flags: {pulse: 1}}});
      const plain = Move('Flash Cannon', {overrides: {flags: {}}});
      const boosted = calculate(
        Pokemon('Blastoise-Mega', {ability: 'Mega Launcher'}), defender, pulse
      ).range()[1];
      const neutral = calculate(
        Pokemon('Blastoise-Mega', {ability: 'Torrent'}), defender, plain
      ).range()[1];

      expect(boosted / neutral).toBeCloseTo(1.5, 1);
    });

    test('Protean does not grant STAB on Future Sight', () => {
      const defender = Pokemon('Blissey');
      const protean = calculate(
        Pokemon('Greninja', {ability: 'Protean'}), defender, Move('Future Sight')
      ).range()[1];
      const torrent = calculate(
        Pokemon('Greninja', {ability: 'Torrent'}), defender, Move('Future Sight')
      ).range()[1];

      expect(protean).toBe(torrent);
    });
  });
});
