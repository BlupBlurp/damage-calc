function placeBsBtn() {
	var importBtn = "<button id='import' class='bs-btn bs-btn-default'>Import</button>";
	if (!$("#import-1_wrapper #import").length) {
		$("#import-1_wrapper").append(importBtn);
	}

	$(document).off("click", "#import").on("click", "#import", function (e) {
		e.preventDefault();
		var textareas = document.getElementsByClassName("import-team-text");
		var nameInputs = document.getElementsByClassName("import-name-text");
		if (!textareas.length || !nameInputs.length) {
			alert("Import UI is not available on this page.");
			return;
		}
		var pokes = textareas[0].value;
		var name = nameInputs[0].value.trim() === "" ? "Custom Set" : nameInputs[0].value;
		addSets(pokes, name);
	});
}

function ExportPokemon(pokeInfo) {
	var pokemon = createPokemon(pokeInfo);
	var gender = pokeInfo.find(".gender").val() || 'N';
	var EV_counter = 0;
	var finalText = checkExceptionsExport(pokemon.name);
	if (gender !== 'N') finalText += " (" + gender + ")";
	if (pokemon.item) finalText += " @ " + pokemon.item;
	finalText += "\n";
	if (pokemon.ability) finalText += "Ability: " + pokemon.ability + "\n";
	if (pokemon.level !== 100) finalText += "Level: " + pokemon.level + "\n";
	if (gen === 9) {
		var teraType = pokeInfo.find(".teraType").val();
		if (teraType !== undefined && teraType !== pokemon.types[0]) {
			finalText += "Tera Type: " + teraType + "\n";
		}
	}
	if (pokeInfo.find(".gmaxToggle").prop("checked")) finalText += "Gigantamax: Yes \n";
	if (gen === 0 || gen > 2) {
		var EVs_Array = [];
		for (var stat in pokemon.evs) {
			var ev = pokemon.evs[stat] ? pokemon.evs[stat] : 0;
			if (ev > 0) {
				EVs_Array.push(ev + " " + calc.Stats.displayStat(stat));
			}
			EV_counter += ev;
			if (EV_counter > 510) break;
		}
		if (EVs_Array.length > 0) {
			finalText += "EVs: ";
			finalText += serialize(EVs_Array, " / ");
			finalText += "\n";
		}
		if (pokemon.nature) {
			finalText += pokemon.nature + " Nature" + "\n";
		}
	}
	var IVs_Array = [];
	for (var stat in pokemon.ivs) {
		var iv = pokemon.ivs[stat] ? pokemon.ivs[stat] : 0;
		if (iv < 31) {
			IVs_Array.push(iv + " " + calc.Stats.displayStat(stat));
		}
	}
	if (IVs_Array.length > 0) {
		finalText += "IVs: ";
		finalText += serialize(IVs_Array, " / ");
		finalText += "\n";
	}

	for (var i = 0; i < 4; i++) {
		var moveName = pokemon.moves[i].name;
		if (moveName !== "(No Move)") {
			finalText += "- " + moveName + "\n";
		}
	}
	finalText = finalText.trim();
	$("textarea.import-team-text").val(finalText);
}

$("#exportL").click(function () {
	ExportPokemon($("#p1"));
});

$("#exportR").click(function () {
	ExportPokemon($("#p2"));
});

function ExportInGameTeam(pokeInfo) {
	if (typeof window.getActiveInGameTrainerId !== 'function' || typeof window.exportInGameTeamText !== 'function') {
		alert('In-game team export is not available.');
		return;
	}
	var trainerId = window.getActiveInGameTrainerId(pokeInfo);
	if (!trainerId) {
		alert('Select an in-game trainer team first.');
		return;
	}
	var text = window.exportInGameTeamText(trainerId);
	if (!text) {
		alert('Could not export this trainer team.');
		return;
	}
	$('textarea.import-team-text').val(text);
}

$("#exportTeamR").click(function () {
	ExportInGameTeam($('#p2'));
});

function serialize(array, separator) {
	var text = "";
	for (var i = 0; i < array.length; i++) {
		if (i < array.length - 1) {
			text += array[i] + separator;
		} else {
			text += array[i];
		}
	}
	return text;
}

function statToLegacyStat(stat, gen) {
	switch (stat) {
	case 'hp':
		return "hp";
	case 'atk':
		return "at";
	case 'def':
		return "df";
	case 'spa':
		if (gen == 1) {
			return "sl";
		}
		return "sa";
	case 'spd':
		return "sd";
	case 'spe':
		return "sp";
	}
}

function findSpecies(row) {
	row = row.split(/[()@]/);
	// Skip if the row contains the ability As One (Spectrier / Glastrier),
	// so that it is not treated as a separate Pokemon.
	if (row.length > 0 && row[0].includes('As One')) return {offset: undefined};
	var name;
	var offset;
	for (var j = 0; j < row.length && offset === undefined; j++) {
		name = checkExceptionsImport(row[j].trim());
		if (calc.SPECIES[9][name] !== undefined) offset = j;
	}
	return {name: name, offset: offset};
}

function getGender(currentRow, j) {
	var gender;
	for (; j < currentRow.length; j++) {
		gender = currentRow[j].trim();
		if (gender === 'M' || gender === 'F' || gender === 'N') return gender;
	}
}

function getItem(currentRow, j) {
	var item;
	for (; j < currentRow.length; j++) {
		item = currentRow[j].trim();
		if (calc.ITEMS[9].indexOf(item) !== -1) return item;
	}
}

function getStats(currentPoke, rows, x) {
	currentPoke.nature = "Serious";
	var currentEV;
	var currentIV;
	var currentNature;
	currentPoke.level = 100;
	for (; x < rows.length && findSpecies(rows[x]).offset === undefined; x++) {
		var currentRow = rows[x] ? rows[x].split(/[/:]/) : '';
		var evs = {};
		var ivs = {};
		var dvs = {};
		var ev;
		var ability;
		var teraType;
		var j;

		switch (currentRow[0]) {
		case 'Level':
			currentPoke.level = parseInt(currentRow[1].trim());
			break;
		case 'EVs':
			if (gen === 1) {
				evs['hp'] = 0;
				evs['at'] = 0;
				evs['df'] = 0;
				evs['sl'] = 0;
				evs['sp'] = 0;
			} else if (gen === 2) {
				evs['hp'] = 0;
				evs['at'] = 0;
				evs['df'] = 0;
				evs['sa'] = 0;
				evs['sd'] = 0;
				evs['sp'] = 0;
			}
			for (j = 1; j < currentRow.length; j++) {
				currentEV = currentRow[j].trim().split(" ");
				currentEV[1] = statToLegacyStat(currentEV[1].toLowerCase(), gen);
				evs[currentEV[1]] = parseInt(currentEV[0]);
			}
			// Initialize unmentioned EV stats to 0 to prevent defaulting to 84
			var allStats = ['hp', 'at', 'df', 'sa', 'sd', 'sp'];
			for (var k = 0; k < allStats.length; k++) {
				if (evs[allStats[k]] === undefined) {
					evs[allStats[k]] = 0;
				}
			}
			currentPoke[$('#champions').prop('checked') ? 'sps' : 'evs'] = evs;
			break;
		case 'IVs':
			for (j = 1; j < currentRow.length; j++) {
				currentIV = currentRow[j].trim().split(" ");
				currentIV[1] = statToLegacyStat(currentIV[1].toLowerCase(), gen);
				if (gen === 1 || gen === 2) dvs[currentIV[1]] = Math.floor(parseInt(currentIV[0]) / 2);
				else ivs[currentIV[1]] = parseInt(currentIV[0]);
			}
			if (gen === 1 || gen === 2) currentPoke.dvs = dvs;
			else currentPoke.ivs = ivs;
			break;
		case 'Ability':
			ability = currentRow[1] ? currentRow[1].trim() : '';
			if (calc.ABILITIES[9].indexOf(ability) !== -1) currentPoke.ability = ability;
			break;
		case 'Tera Type':
			teraType = currentRow[1] ? currentRow[1].trim() : '';
			if (Object.keys(calc.TYPE_CHART[9]).slice(1).indexOf(teraType) !== -1) currentPoke.teraType = teraType;
			break;
		case 'Gigantamax':
			if (currentRow[1].trim() === "Yes") currentPoke.isGmax = true;
			break;
		}

		currentNature = rows[x] ? rows[x].trim().split(" ") : '';
		if (currentNature[1] === "Nature" && currentNature[0] != "-") currentPoke.nature = currentNature[0];
	}
	return currentPoke;
}

function getMoves(currentPoke, rows, x) {
	var movesFound = false;
	var move;
	var moves = [];
	for (; x < rows.length && findSpecies(rows[x]).offset === undefined; x++) {
		if (rows[x]) {
			if (rows[x][0] === "-") {
				movesFound = true;
				move = rows[x].slice(2).replace("[", "").replace("]", "").trim().replace(/\s+/g, " ");
				moves.push(move);
			} else if (movesFound === true) {
				break;
			}
		}
	}
	currentPoke.moves = moves;
	return currentPoke;
}

function readCustomSets() {
	if (!localStorage.customsets) return {};
	try {
		return JSON.parse(localStorage.customsets) || {};
	} catch (e) {
		return {};
	}
}
window.readCustomSets = readCustomSets;

// The "Only show imported sets" filter is a per-browser preference, so it is
// persisted and restored instead of resetting on every page load.
var IMPORTED_SETS_FILTER_KEY = 'importedSetsFilter';

function readImportedSetsFilter() {
	try {
		return localStorage.getItem(IMPORTED_SETS_FILTER_KEY) === 'true';
	} catch (e) {
		return false;
	}
}

function saveImportedSetsFilter(enabled) {
	try {
		localStorage.setItem(IMPORTED_SETS_FILTER_KEY, enabled ? 'true' : 'false');
	} catch (e) {
		console.error('Could not save the imported-sets filter:', e);
	}
}

// Showdown pastes omit stats at their default, so imported sets without an EV
// line must use 0 EVs rather than the random-battle 84-EV default.
function zeroLegacyEvs() {
	return {hp: 0, at: 0, df: 0, sa: 0, sd: 0, sp: 0};
}

function addToDex(poke) {
	var dexObject = {};
	if (poke.ability !== undefined) {
		dexObject.ability = poke.ability;
	}
	if (poke.teraType !== undefined) {
		dexObject.teraType = poke.teraType;
	}
	dexObject.isGmax = poke.isGmax;
	dexObject.level = poke.level;
	dexObject.evs = poke.evs || zeroLegacyEvs();
	dexObject.ivs = poke.ivs;
	dexObject.dvs = poke.dvs;
	if (poke.sps !== undefined) {
		dexObject.sps = poke.sps;
	}
	dexObject.moves = poke.moves;
	dexObject.nature = poke.nature;
	dexObject.gender = poke.gender;
	dexObject.item = poke.item;
	dexObject.isCustomSet = poke.isCustomSet;
	if (poke.trainerId) dexObject.trainerId = poke.trainerId;
	if (poke.team) dexObject.team = poke.team;
	if (poke.teamSlot) dexObject.teamSlot = poke.teamSlot;
	var customsets = readCustomSets();
	if (!customsets[poke.name]) {
		customsets[poke.name] = {};
	}
	customsets[poke.name][poke.nameProp] = dexObject;
	if (poke.name === "Aegislash-Blade") {
		if (!customsets["Aegislash-Shield"]) customsets["Aegislash-Shield"] = {};
		if (!customsets["Aegislash-Both"]) customsets["Aegislash-Both"] = {};
		customsets["Aegislash-Shield"][poke.nameProp] = dexObject;
		customsets["Aegislash-Both"][poke.nameProp] = dexObject;
	}
	updateDex(customsets);
}

function getWritableSetdexMaps() {
	var maps = [];

	if (typeof window.setdex === 'object' && window.setdex) maps.push(window.setdex);

	if (typeof window.SETDEX !== 'undefined' && Array.isArray(window.SETDEX)) {
		for (var i = 0; i < window.SETDEX.length; i++) {
			if (typeof window.SETDEX[i] === 'object' && window.SETDEX[i]) maps.push(window.SETDEX[i]);
		}
	}

	var legacyNames = [
		'SETDEX_SV', 'SETDEX_SS', 'SETDEX_SM', 'SETDEX_XY', 'SETDEX_BW',
		'SETDEX_DPP', 'SETDEX_ADV', 'SETDEX_GSC', 'SETDEX_RBY'
	];
	for (var j = 0; j < legacyNames.length; j++) {
		var name = legacyNames[j];
		if (typeof window[name] === 'undefined') window[name] = {};
		if (typeof window[name] === 'object' && window[name]) maps.push(window[name]);
	}

	var deduped = [];
	for (var k = 0; k < maps.length; k++) {
		if (deduped.indexOf(maps[k]) === -1) deduped.push(maps[k]);
	}
	return deduped;
}

function updateDex(customsets) {
	var maps = getWritableSetdexMaps();
	for (var pokemon in customsets) {
		for (var moveset in customsets[pokemon]) {
			for (var i = 0; i < maps.length; i++) {
				if (!maps[i][pokemon]) maps[i][pokemon] = {};
				maps[i][pokemon][moveset] = customsets[pokemon][moveset];
			}
		}
	}
	localStorage.customsets = JSON.stringify(customsets);
}
window.updateDex = updateDex;

function getNextCustomImportName() {
	var base = 'Custom Set';
	var customsets = readCustomSets();
	var used = {};
	for (var species in customsets) {
		for (var setKey in customsets[species]) {
			var set = customsets[species][setKey];
			if (!set || !set.isCustomSet) continue;
			var teamName = set.trainerId ? String(set.trainerId) : String(setKey).replace(/-\d+$/, '');
			if (teamName === base) {
				used[1] = true;
			} else {
				var match = teamName.match(/^Custom Set (\d+)$/);
				if (match) used[parseInt(match[1])] = true;
			}
		}
	}
	var n = 1;
	while (used[n]) n++;
	return n === 1 ? base : base + ' ' + n;
}

function setImportNameFields(name) {
	var nameInputs = document.getElementsByClassName('import-name-text');
	for (var i = 0; i < nameInputs.length; i++) {
		nameInputs[i].value = name;
	}
}

function makeUniqueSetKey(customsets, speciesName, desiredKey) {
	if (!customsets[speciesName] || !customsets[speciesName][desiredKey]) return desiredKey;
	var slot = 2;
	while (customsets[speciesName][desiredKey + '-' + slot]) slot++;
	return desiredKey + '-' + slot;
}

function addSets(pokes, name) {
	var rows = pokes.split("\n");
	var currentRow;
	var species;
	var currentPoke;
	var addedPokes = 0;
	// Every set in one import belongs to the same trainer team, even when the
	// individual sets are nicknamed.
	var teamId = name;
	var ingameTeamRoster = [];
	var customsets = readCustomSets();
	for (var i = 0; i < rows.length; i++) {
		species = findSpecies(rows[i]);
		if (species.offset !== undefined) {
			currentRow = rows[i].split(/[()@]/);
			currentPoke = JSON.parse(JSON.stringify(calc.SPECIES[9][species.name]));
			currentPoke.name = species.name;
			currentPoke.gender = getGender(currentRow, species.offset + 1);
			currentPoke.item = getItem(currentRow, species.offset + 1);
			currentPoke = getStats(currentPoke, rows, i + 1);
			currentPoke = getMoves(currentPoke, rows, i + 1);
			if (currentRow[species.offset].trim().endsWith('-Gmax')) currentPoke.isGmax = true;
			if (species.offset === 1 && currentRow[0].trim()) {
				currentPoke.nameProp = currentRow[0].trim();
			} else {
				currentPoke.nameProp = name;
			}
			currentPoke.isCustomSet = true;
			// Always assign trainer/team metadata so imported sets are grouped as a team in any source mode
			currentPoke.trainerId = teamId;
			currentPoke.teamSlot = ingameTeamRoster.length + 1;
			if (customsets[currentPoke.name] && customsets[currentPoke.name][currentPoke.nameProp]) {
				currentPoke.nameProp = makeUniqueSetKey(customsets, currentPoke.name, currentPoke.nameProp);
			}
			ingameTeamRoster.push(currentPoke.name);
			addToDex(currentPoke);
			// Refresh the snapshot after addToDex persisted the set under its final key.
			customsets = readCustomSets();
			addedPokes++;
		}
	}
	if (addedPokes > 0) {
		// Register the team for trainer-team-strip rendering in both source modes
		if (ingameTeamRoster.length &&
			typeof window.registerCustomInGameTeam === 'function') {
			window.registerCustomInGameTeam(teamId, ingameTeamRoster);
		}
		alert("Successfully imported " + addedPokes + (addedPokes === 1 ? " set" : " sets"));
		setImportNameFields(getNextCustomImportName());
		loadDefaultLists();
		if (typeof window.reapplyImportedSetsFilter === 'function') {
			window.reapplyImportedSetsFilter();
		}
		$(allPokemon("#importedSetsOptions")).css("display", "inline");
	} else {
		alert("No sets imported, please check your syntax and try again");
	}
}

function checkExceptionsImport(poke) {
	if (poke.endsWith('-Gmax')) {
		poke = poke.slice(0, -5);
	}
	switch (poke) {
	case 'Alcremie-Vanilla-Cream':
	case 'Alcremie-Ruby-Cream':
	case 'Alcremie-Matcha-Cream':
	case 'Alcremie-Mint-Cream':
	case 'Alcremie-Lemon-Cream':
	case 'Alcremie-Salted-Cream':
	case 'Alcremie-Ruby-Swirl':
	case 'Alcremie-Caramel-Swirl':
	case 'Alcremie-Rainbow-Swirl':
		poke = "Alcremie";
		break;
	case 'Aegislash':
	case 'Aegislash-Both':
		poke = "Aegislash-Blade";
		break;
	case 'Basculin-Red-Striped':
		poke = "Basculin";
		break;
	case 'Burmy-Plant':
	case 'Burmy-Sandy':
	case 'Burmy-Trash':
		poke = "Burmy";
		break;
	case 'Calyrex-Ice-Rider':
		poke = "Calyrex-Ice";
		break;
	case 'Calyrex-Shadow-Rider':
		poke = "Calyrex-Shadow";
		break;
	case 'Deerling-Summer':
	case 'Deerling-Autumn':
	case 'Deerling-Winter':
	case 'Deerling-Spring':
		poke = "Deerling";
		break;
	case 'Flabébé-Blue':
	case 'Flabébé-Orange':
	case 'Flabébé-Red':
	case 'Flabébé-White':
	case 'Flabébé-Yellow':
	case 'Flabebe':
	case 'Flabebe-Blue':
	case 'Flabebe-Orange':
	case 'Flabebe-Red':
	case 'Flabebe-White':
	case 'Flabebe-Yellow':
		poke = "Flabébé";
		break;
	case 'Floette-Blue':
	case 'Floette-Orange':
	case 'Floette-Red':
	case 'Floette-White':
	case 'Floette-Yellow':
		poke = "Floette";
		break;
	case 'Florges-Blue':
	case 'Florges-Orange':
	case 'Florges-Red':
	case 'Florges-White':
	case 'Florges-Yellow':
		poke = "Florges";
		break;
	case 'Furfrou-Dandy':
	case 'Furfrou-Debutante':
	case 'Furfrou-Diamond':
	case 'Furfrou-Heart':
	case 'Furfrou-Kabuki':
	case 'Furfrou-La-Reine':
	case 'Furfrou-Matron':
	case 'Furfrou-Natural':
	case 'Furfrou-Pharaoh':
	case 'Furfrou-Star':
		poke = "Furfrou";
		break;
	case 'Gastrodon-East':
	case 'Gastrodon-West':
		poke = "Gastrodon";
		break;
	case 'Giratina-Altered':
		poke = "Giratina";
		break;
	case 'Gourgeist-Average':
	case 'Gourgeist-Medium':
		poke = "Gourgeist";
		break;
	case 'Gourgeist-Jumbo':
		poke = "Gourgeist-Super";
		break;
	case 'Mimikyu-Busted-Totem':
		poke = "Mimikyu-Totem";
		break;
	case 'Mimikyu-Busted':
		poke = "Mimikyu";
		break;
	case 'Minior-Red':
	case 'Minior-Orange':
	case 'Minior-Yellow':
	case 'Minior-Green':
	case 'Minior-Blue':
	case 'Minior-Indigo':
	case 'Minior-Violet':
		poke = "Minior";
		break;
	case 'Poltchageist-Artisan':
	case 'Poltchageist-Counterfeit':
		poke = "Poltchageist";
		break;
	case 'Polteageist-Antique':
	case 'Polteageist-Phony':
		poke = "Polteageist";
		break;
	case 'Pumpkaboo-Average':
	case 'Pumpkaboo-Medium':
		poke = "Pumpkaboo";
		break;
	case 'Pumpkaboo-Jumbo':
		poke = "Pumpkaboo-Super";
		break;
	case 'Sawsbuck-Summer':
	case 'Sawsbuck-Autumn':
	case 'Sawsbuck-Winter':
	case 'Sawsbuck-Spring':
		poke = "Sawsbuck";
		break;
	case 'Shellos-East':
	case 'Shellos-West':
		poke = "Shellos";
		break;
	case 'Sinistcha-Masterpiece':
	case 'Sinistcha-Unremarkable':
		poke = "Sinistcha";
		break;
	case 'Sinistea-Antique':
	case 'Sinistea-Phony':
		poke = "Sinistea";
		break;
	case 'Tastugiri-Curly':
		poke = "Tatsugiri";
		break;
	case 'Unown-A':
	case 'Unown-B':
	case 'Unown-C':
	case 'Unown-D':
	case 'Unown-E':
	case 'Unown-F':
	case 'Unown-G':
	case 'Unown-H':
	case 'Unown-I':
	case 'Unown-J':
	case 'Unown-K':
	case 'Unown-L':
	case 'Unown-M':
	case 'Unown-N':
	case 'Unown-O':
	case 'Unown-P':
	case 'Unown-Q':
	case 'Unown-R':
	case 'Unown-S':
	case 'Unown-T':
	case 'Unown-U':
	case 'Unown-V':
	case 'Unown-W':
	case 'Unown-X':
	case 'Unown-Y':
	case 'Unown-Z':
	case 'Unown-Exclamation':
	case 'Unown-Question':
		poke = "Unown";
		break;
	case 'Vivillon-Archipelago':
	case 'Vivillon-Continental':
	case 'Vivillon-Elegant':
	case 'Vivillon-Garden':
	case 'Vivillon-High Plains':
	case 'Vivillon-Icy Snow':
	case 'Vivillon-Meadow':
	case 'Vivillon-Modern':
	case 'Vivillon-Monsoon':
	case 'Vivillon-Ocean':
	case 'Vivillon-Polar':
	case 'Vivillon-River':
	case 'Vivillon-Sandstorm':
	case 'Vivillon-Savanna':
	case 'Vivillon-Sun':
	case 'Vivillon-Tundra':
		poke = "Vivillon";
		break;
	case 'Vivillon-Pokéball':
		poke = "Vivillon-Pokeball";
		break;
	case 'Wormadam-Plant':
		poke = "Wormadam";
		break;
	case 'Xerneas-Neutral':
		poke = "Xerneas";
		break;
	}
	return poke;
}

function checkExceptionsExport(name) {
	switch (name) {
	case 'Aegislash-Shield':
	case 'Aegislash-Both':
		name = "Aegislash";
		break;
	}
	return name;
}

$(allPokemon("#clearSets")).click(function () {
	if (confirm("Are you sure you want to delete your custom sets? This action cannot be undone.")) {
		localStorage.removeItem("customsets");
		alert("Custom Sets successfully cleared. Please refresh the page.");
		$(allPokemon("#importedSetsOptions")).hide();
		loadDefaultLists();
	}
});

$(allPokemon("#importedSets")).click(function () {
	var pokeID = $(this).parent().parent().prop("id");
	var showCustomSets = $(this).prop("checked");
	saveImportedSetsFilter(showCustomSets);
	// Both sides share one filter preference; keep their checkboxes in sync.
	$(allPokemon("#importedSets")).prop("checked", showCustomSets);
	if (showCustomSets) {
		if (typeof window.reapplyImportedSetsFilter === 'function') {
			window.reapplyImportedSetsFilter();
		} else {
			loadCustomList(pokeID);
		}
	} else {
		loadDefaultLists();
	}
});

$(document).ready(function () {
	placeBsBtn();
	if (localStorage.customsets) {
		updateDex(readCustomSets());
		if (typeof window.rebuildCustomInGameTrainerTeamsFromStorage === 'function') {
			window.rebuildCustomInGameTrainerTeamsFromStorage();
		}
		setImportNameFields(getNextCustomImportName());
		$(allPokemon("#importedSetsOptions")).css("display", "inline");
		if (readImportedSetsFilter()) {
			$(allPokemon("#importedSets")).prop("checked", true);
			if (typeof window.reapplyImportedSetsFilter === 'function') {
				window.reapplyImportedSetsFilter();
			}
		}
		// Custom sets are only in setdex now; in-game mode starts on the first one.
		if (typeof window.applyInGameDefaultLeftSet === 'function' && window.applyInGameDefaultLeftSet()) {
			if (typeof window.performCalculations === 'function') window.performCalculations();
		}
	} else {
		loadDefaultLists();
	}
});
