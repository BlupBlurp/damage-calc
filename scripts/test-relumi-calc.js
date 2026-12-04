'use strict';

// Loads the classic (non-bundled) calc scripts in randoms.html order, then applies
// the Relumi dex swap. This catches regressions that only exist in the browser:
// calc/move.js and calc/items.js overwrite the global data-layer constructors.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const calcDir = path.join(root, 'dist', 'calc');
const files = [
	'util.js',
	'stats.js',
	'data/species.js',
	'data/types.js',
	'data/natures.js',
	'data/abilities.js',
	'data/moves.js',
	'data/items.js',
	'data/index.js',
	'move.js',
	'pokemon.js',
	'field.js',
	'items.js',
	'mechanics/util.js',
	'mechanics/gen789.js',
	'mechanics/gen56.js',
	'mechanics/gen4.js',
	'mechanics/gen3.js',
	'mechanics/gen12.js',
	'calc.js',
	'desc.js',
	'result.js',
	'adaptable.js',
	'index.js',
];

const sandbox = {window: {}, console};
vm.createContext(sandbox);
vm.runInContext(`
	this.__createBinding = function (o, m, k, k2) {
		if (k2 === undefined) k2 = k;
		o[k2] = m[k];
	};
	var calc = exports = {};
	function require() { return exports; }
`, sandbox);
for (const file of files) {
	vm.runInContext(fs.readFileSync(path.join(calcDir, file), 'utf8'), sandbox, {filename: file});
}
vm.runInContext(
	fs.readFileSync(path.join(root, 'src', 'js', 'data', 'relumi-dex-overrides.js'), 'utf8'),
	sandbox,
	{filename: 'relumi-dex-overrides.js'}
);

let failed = false;
function check(name, fn) {
	try {
		const ok = fn();
		if (!ok) throw new Error('check returned false');
		console.log('ok - ' + name);
	} catch (err) {
		failed = true;
		console.error('not ok - ' + name);
		console.error(String(err && err.stack || err));
	}
}

check('runtime dex swap rebuilds species, moves, abilities and items', () => {
	const result = vm.runInContext(`(function () {
		calc.SPECIES[9] = window.RELUMI_DEX_OVERRIDES.species;
		calc.MOVES[9] = window.RELUMI_DEX_OVERRIDES.moves;
		calc.ABILITIES[9] = window.RELUMI_DEX_OVERRIDES.abilities;
		calc.ITEMS[9] = window.RELUMI_DEX_OVERRIDES.items;
		var gen = calc.Generations.get(9);
		var absol = gen.species.get('absol');
		var shadowClaw = gen.moves.get('shadowclaw');
		var flashCannon = gen.moves.get('flashcannon');
		return {
			absol: absol && absol.baseStats,
			shadowClaw: shadowClaw && {bp: shadowClaw.basePower, flags: shadowClaw.flags},
			flashCannon: flashCannon && {bp: flashCannon.basePower, flags: flashCannon.flags},
			toxicBoost: gen.abilities.get('toxicboost') && gen.abilities.get('toxicboost').name,
			leftovers: gen.items.get('leftovers') && gen.items.get('leftovers').name,
		};
	})()`, sandbox);
	return result.absol.hp === 75 && result.absol.atk === 130 &&
		result.shadowClaw.bp === 80 && result.shadowClaw.flags.slicing === 1 &&
		result.flashCannon.bp === 80 && result.flashCannon.flags.pulse === 1 &&
		result.toxicBoost === 'Toxic Boost' && result.leftovers === 'Leftovers';
});

check('Relumi ability mechanics use the swapped data', () => {
	const result = vm.runInContext(`(function () {
		var gen = calc.Generations.get(9);
		var target = new calc.Pokemon(gen, 'Garchomp');
		var zangoose = new calc.Pokemon(gen, 'Zangoose', {ability: 'Toxic Boost', status: 'tox'});
		var base = new calc.Pokemon(gen, 'Zangoose', {ability: 'Immunity', status: 'tox'});
		var move = new calc.Move(gen, 'Return');
		var field = new calc.Field({isRelumi: true});
		return {
			base: calc.calculate(gen, base, target, move).range()[1],
			vanilla: calc.calculate(gen, zangoose, target, move).range()[1],
			relumi: calc.calculate(gen, zangoose, target, move, field).range()[1],
			sharp: calc.calculate(gen,
				new calc.Pokemon(gen, 'Absol', {ability: 'Sharpness'}),
				target, new calc.Move(gen, 'Shadow Claw'), field).range()[1],
			neutral: calc.calculate(gen,
				new calc.Pokemon(gen, 'Absol', {ability: 'Super Luck'}),
				target, new calc.Move(gen, 'Shadow Claw'), field).range()[1],
		};
	})()`, sandbox);
	return result.vanilla / result.base > 1.45 && result.vanilla / result.base < 1.55 &&
		result.relumi / result.base > 1.95 && result.relumi / result.base < 2.05 &&
		result.sharp / result.neutral > 1.45 && result.sharp / result.neutral < 1.55;
});

if (failed) process.exit(1);
console.log('2 relumi calc tests passed');
