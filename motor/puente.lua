-- Happy Exile · puente entre el motor de Path of Building 2 y la interfaz.
-- Lee una petición JSON por línea en stdin y responde una línea JSON en stdout.
-- Se ejecuta con el directorio de trabajo en motor/src.
package.path = package.path .. ";../runtime/lua/?.lua;../runtime/lua/?/init.lua"
arg = arg or {}
local out = io.stdout
local realPrint = print
print = function(...) io.stderr:write(table.concat({ ... }, "\t"), "\n") end
ConPrintfReal = ConPrintf
dofile("HeadlessWrapper.lua")
ConPrintf = function() end
local json = require("dkjson")
local t_insert, m_floor, s_format = table.insert, math.floor, string.format

local strip = function(s)
	if not s then return nil end
	return (tostring(s):gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", ""))
end
local function num(v)
	if type(v) ~= "number" or v ~= v then return nil end
	if v == math.huge then return 1e300 elseif v == -math.huge then return -1e300 end
	return v
end
local function arr(t) return setmetatable(t, { __jsontype = "array" }) end

main = main or __mainObject__.main
main.defaultItemQuality = 0 -- un objeto pegado del juego sin calidad no tiene calidad
-- Sin pantalla no hace falta dibujar el árbol de pasivas en cada fotograma (era una parte notable de cada cambio):
-- se deja abierta la pestaña de notas, que no calcula nada. Los resultados son idénticos.
do
	local init = build.Init
	build.Init = function(self, ...) local r = { init(self, ...) }; self.viewMode = "NOTES"; return unpack(r) end
	build.viewMode = "NOTES"
end
-- Para repartir un cálculo largo en trozos (part de parts) y que la interfaz no espere mucho a cada uno
local function enTrozo(p, i) return not p.parts or (i - 1) % p.parts == (p.part or 0) end
local function ordenadas(t) local k = {}; for id in pairs(t) do k[#k + 1] = id end; table.sort(k, function(a, b) return tostring(a) < tostring(b) end); return k end
local H, undo, redo = {}, {}, {}

------------------------------------------------------------------ líneas que el motor no lee
-- Frases de objetos únicos que el motor no reconoce pero equivalen exactamente a otra que sí calcula.
local EQUIV = {
	{ "^Energy Generation is doubled$", "Meta Skills gain 100%% more Energy" },
	{ "^Inflicts Bleeding on Hit$", "Attacks have 100%% chance to cause Bleeding" },
	{ "^Non%-Channelling Skills deal ([%d.]+%% increased Spell Damage per 100 maximum Life)$", "%1", { type = "SkillType", skillType = SkillType.Channel, neg = true } },
	{ "^([%d.]+%% increased Damage with Hits) against targets in your Presence$", "%1", { type = "ActorCondition", actor = "enemy", var = "EnemyInPresence" } },
	{ "^Bow Attacks have (%+[%d.]+%% Surpassing chance to fire an additional Projectile)$", "%1", nil, ModFlag.Bow },
}
do
	local orig = modLib.parseMod
	modLib.parseMod = function(line, ...)
		if type(line) == "string" then
			for _, q in ipairs(EQUIV) do
				if line:match(q[1]) then
					local l, extra = orig((line:gsub(q[1], q[2])), ...)
					if l and not extra then
						local r = copyTable(l)
						for _, m in ipairs(r) do
							if q[3] then t_insert(m, copyTable(q[3])) end
							if q[4] then m.flags = bit.bor(m.flags or 0, q[4]) end
						end
						return r
					end
				end
			end
		end
		return orig(line, ...)
	end
end

------------------------------------------------------------------ emboscada (Ambushing)
-- El motor lee "X with Ambushing Skills" pero descarta la línea por el resto de texto. Aquí se lee la parte
-- útil y se le añade la condición "Ambushing", que se activa con la casilla de Situación de combate.
do
	local prev = modLib.parseMod
	modLib.parseMod = function(line, ...)
		if type(line) == "string" then
			local base = line:match("^(.-) with Ambushing %a*%s?Skills$") or line:match("^(.-) with Ambushing Skills$")
			if base then
				local l, extra = prev(base, ...)
				if l and not extra and #l > 0 then
					local r = copyTable(l)
					for _, m in ipairs(r) do t_insert(m, { type = "Condition", var = "Ambushing" }) end
					return r
				end
			end
		end
		return prev(line, ...)
	end
	-- efectos de las propias habilidades cuando atacan desde emboscada
	local M = data.skillStatMap
	local function cond(v) return { type = "Condition", var = v } end
	M["active_skill_damage_+%_final_while_dual_wielding_when_ambushing"] = { { name = "Damage", type = "MORE", flags = 0, keywordFlags = 0, cond("DualWielding"), cond("Ambushing") } }
	M["num_additional_projectiles_per_darkness_consumed"] = { { name = "ProjectileCount", type = "BASE", flags = 0, keywordFlags = 0, { type = "Multiplier", var = "DarknessSpent" }, cond("Ambushing") } }
	-- opciones de Situación de combate
	local cfg = require("Modules.ConfigOptions")
	local pos
	for i, v in ipairs(cfg) do if v.var == "conditionStealthBrokenRecently" then pos = i end end
	if pos then
		t_insert(cfg, pos + 1, { var = "conditionAmbushing", type = "check", label = "Are you attacking from Ambush?", ifCond = "Ambushing",
			tooltip = "Activa los modificadores 'con habilidades de emboscada' y los efectos de las habilidades que cambian al emboscar.",
			apply = function(val, modList, enemyModList) modList:NewMod("Condition:Ambushing", "FLAG", true, "Config") end })
		t_insert(cfg, pos + 2, { var = "multiplierDarknessSpent", type = "count", label = "Darkness spent on the Ambush:", ifMult = "DarknessSpent",
			tooltip = "Oscuridad que gastas al emboscar (solo cuenta si estás atacando desde emboscada).",
			apply = function(val, modList, enemyModList) modList:NewMod("Multiplier:DarknessSpent", "BASE", val, "Config") end })
	end
end

local hookRage
local rageHooked
hookRage = function()
	if rageHooked then return end
	local C = build.calcsTab.calcs
	local orig = C.initEnv
	C.initEnv = function(...)
		local env, a, b, c = orig(...)
		if env and env.player and env.player.activeSkillList then
			for _, sk in ipairs(env.player.activeSkillList) do
				for _, e in ipairs(sk.effectList or {}) do
					if e.grantedEffect and e.grantedEffect.id == "SupportDeathsFuryPlayer" then
						env.modDB:NewMod("Condition:CanGainRage", "FLAG", true, "Inner Rage"); break
					end
				end
			end
		end
		return env, a, b, c
	end
	rageHooked = true
end
local function frame()
	hookRage()
	build.buildFlag = true
	launch.promptMsg = nil
	runCallback("OnFrame")
	if launch.promptMsg then
		local m = strip(launch.promptMsg); launch.promptMsg = nil
		error("motor: " .. m:sub(1, 400), 0)
	end
end

------------------------------------------------------------------ métricas
local KEYS = { "Life", "LifeUnreserved", "Mana", "ManaUnreserved", "EnergyShield", "Ward", "Spirit", "SpiritUnreserved",
	"TotalEHP", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken",
	"FireResist", "ColdResist", "LightningResist", "ChaosResist", "FireResistOverCap", "ColdResistOverCap", "LightningResistOverCap", "ChaosResistOverCap",
	"FireResistTotal", "ColdResistTotal", "LightningResistTotal", "ChaosResistTotal",
	"Armour", "Evasion", "EvadeChance", "MeleeEvadeChance", "PhysicalDamageReduction", "EffectiveBlockChance", "EffectiveSpellBlockChance", "DeflectChance",
	"LifeRegenRecovery", "EnergyShieldRegenRecovery", "ManaRegenRecovery", "LifeLeechGainRate", "EnergyShieldLeechGainRate", "ManaLeechGainRate", "NetLifeRegen", "NetManaRegen",
	"TotalDPS", "CombinedDPS", "FullDPS", "AverageHit", "AverageDamage", "Speed", "ProjectileCount", "CritChance", "CritMultiplier", "HitChance", "TotalDotDPS", "BleedDPS", "IgniteDPS", "PoisonDPS", "WithDotDPS",
	"ManaCost", "ManaPerSecondCost", "LifeCost", "EffectiveMovementSpeedMod", "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt", "StunThreshold", "Cooldown", "TotalNumberOfHits", "EHPSurvivalTime", "FireResistMax", "ColdResistMax", "LightningResistMax", "ChaosResistMax", "EnergyShieldRecoveryCap", "BlockChance", "SpellBlockChance", "AccuracyHitChance" }
local function dpsOf(o)
	if (o.FullDPS or 0) > 0 then return o.FullDPS, "full" end
	local d = (o.CombinedDPS or 0) + (o.Minion and o.Minion.CombinedDPS or 0)
	if (o.CombinedAvg or 0) > (o.CombinedDPS or 0) * 1.0001 and (o.CombinedDPS or 0) > 0 then return o.CombinedAvg, "hit" end
	if d <= 0 then d = o.CombinedAvg or o.AverageDamage or 0; return d, "hit" end
	return d, "main"
end
local function metrics(o)
	local r = {}
	for _, k in ipairs(KEYS) do r[k] = num(o[k]) end
	local d, kind = dpsOf(o)
	r.DPS, r.dpsKind = num(d), kind
	local lvl = build.calcsTab.mainEnv and build.calcsTab.mainEnv.enemyLevel or build.characterLevel
	r.enemyLevel, r.monsterLife = lvl, data.monsterLifeTable[lvl]
	r.hasMana = (o.ManaPerSecondCost or 0) > 0 and (o.ManaRegenRecovery or 0) + (o.ManaLeechGainRate or 0) - o.ManaPerSecondCost or nil
	return r
end
local function small(o)
	local d = dpsOf(o)
	return { DPS = num(d), TotalEHP = num(o.TotalEHP), Life = num(o.Life), EnergyShield = num(o.EnergyShield), Mana = num(o.Mana),
		FireResist = num(o.FireResist), ColdResist = num(o.ColdResist), LightningResist = num(o.LightningResist), ChaosResist = num(o.ChaosResist),
		Armour = num(o.Armour), Evasion = num(o.Evasion), Spirit = num(o.Spirit), Str = num(o.Str), Dex = num(o.Dex), Int = num(o.Int),
		EffectiveMovementSpeedMod = num(o.EffectiveMovementSpeedMod), ManaRegenRecovery = num(o.ManaRegenRecovery), LifeRegenRecovery = num(o.LifeRegenRecovery) }
end
local function calc(override)
	local f, base = build.calcsTab:GetMiscCalculator()
	return f(override or {}, true), base
end

------------------------------------------------------------------ objetos
local function itemData(item)
	if not item then return nil end
	local lines = arr {}
	local function add(list, kind)
		for _, ml in ipairs(list or {}) do
			if item:CheckModLineVariant(ml) then
				local ok, txt = pcall(itemLib.formatModLine, ml)
				local t = ok and txt and strip(txt) or ml.line
				t = t and t:gsub("%s*%(Not supported in PoB yet%)", "")
				if t and t ~= "" then
					t_insert(lines, { t = t, k = ml.crafted and "crafted" or ml.desecrated and "desecrated" or ml.fractured and "fractured" or kind, bad = (ml.extra and true) or nil })
				end
			end
		end
	end
	add(item.enchantModLines, "enchant"); add(item.runeModLines, "rune"); add(item.implicitModLines, "implicit"); add(item.explicitModLines, "explicit")
	local runes = arr {}
	for _, r in ipairs(item.runes or {}) do if r ~= "None" then t_insert(runes, r) end end
	local a = item.armourData or {}
	local w = item.weaponData and item.weaponData[1]
	return { id = item.id, name = strip(item.name), title = item.title, base = item.baseName, rarity = item.rarity, type = item.type, ilvl = item.itemLevel, quality = item.quality,
		level = item.requirements and item.requirements.level, lines = lines, runes = runes, sockets = item.itemSocketCount, corrupted = item.corrupted,
		armour = num(a.Armour), evasion = num(a.Evasion), es = num(a.EnergyShield), ward = num(a.Ward),
		dps = w and num(w.TotalDPS) or nil, pdps = w and num(w.PhysicalDPS) or nil, edps = w and num(w.ElementalDPS) or nil, aps = w and num(w.AttackRate) or nil, crit = w and num(w.CritChance) or nil }
end
local MAIN = { ["Weapon 1"] = 1, ["Weapon 2"] = 1, ["Weapon 1 Swap"] = 1, ["Weapon 2 Swap"] = 1, ["Weapon 1 Set 3"] = 1, ["Weapon 2 Set 3"] = 1, Helmet = 1, ["Body Armour"] = 1, Gloves = 1, Boots = 1, Amulet = 1, ["Ring 1"] = 1, ["Ring 2"] = 1, ["Ring 3"] = 1, Belt = 1, ["Charm 1"] = 1, ["Charm 2"] = 1, ["Charm 3"] = 1, ["Flask 1"] = 1, ["Flask 2"] = 1, ["Arm 1"] = 1, ["Arm 2"] = 1, ["Leg 1"] = 1, ["Leg 2"] = 1, ["Prospero's Coin 1"] = 1, ["Prospero's Coin 2"] = 1 }
local function slotsData()
	local r = arr {}
	for _, slot in ipairs(build.itemsTab.orderedSlots) do
		local isJewel = slot.nodeId ~= nil
		local shown = true
		if isJewel then shown = build.spec.allocNodes[slot.nodeId] ~= nil
		else local ok, v = pcall(slot.IsShown, slot); shown = ok and v end
		if (slot.selItemId or 0) ~= 0 or (shown and (isJewel or MAIN[slot.slotName] or slot.slotName:find("Jewel Socket"))) then
			t_insert(r, { slot = slot.slotName, node = slot.nodeId, item = (slot.selItemId or 0) ~= 0 and slot.selItemId or nil, shown = shown and true or false, active = slot.active })
		end
	end
	return r
end

------------------------------------------------------------------ habilidades
local function gemInfo(g)
	local d = g.gemData
	local e = g.grantedEffect or (d and d.grantedEffect)
	return { name = g.nameSpec, id = g.gemId, eff = e and e.id, level = g.level, quality = g.quality, enabled = g.enabled, count = g.count, err = g.errMsg and strip(g.errMsg) or nil,
		support = e and e.support and true or nil, color = e and e.color, tags = d and d.tagString, max = d and d.naturalMaxLevel, reqLevel = g.reqLevel, lineage = e and e.isLineage or nil, tier = d and d.Tier }
end
local function skillsData()
	local r = arr {}
	for i, g in ipairs(build.skillsTab.socketGroupList) do
		local gems = arr {}
		for _, x in ipairs(g.gemList) do t_insert(gems, gemInfo(x)) end
		local act = arr {}
		for _, s in ipairs(g.displaySkillList or {}) do t_insert(act, strip(build.calcsTab.calcs.getActiveSkillDisplayName(s))) end
		local sets = {}
		for k = 1, 3 do sets[k] = g["set" .. k] ~= false end
		t_insert(r, { sets = sets, locked = (build.skillsTab:IsSocketGroupWeaponSetLocked(g) or g.forcedBoth) and true or false, label = g.label, display = strip(g.displayLabel), enabled = g.enabled, full = g.includeInFullDPS and true or false, source = g.source and strip(g.source) or nil, slot = g.slot,
			gems = gems, skills = act, mainSkill = g.mainActiveSkill or 1 })
	end
	return r
end

------------------------------------------------------------------ estado
local function titled(order, sets, active, def)
	local r = arr {}
	for _, id in ipairs(order) do t_insert(r, { id = id, title = strip(sets[id].title or def), active = id == active or nil }) end
	return r
end
local function optionsData()
	local c = build.controls
	local function list(ctrl)
		if not ctrl or not ctrl.shown or (type(ctrl.shown) == "function" and not ctrl.shown()) then return nil end
		local l = arr {}
		for i, v in ipairs(ctrl.list or {}) do l[i] = strip(type(v) == "table" and v.label or v) or "?" end
		if #l < 2 then return nil end
		return { list = l, sel = ctrl.selIndex }
	end
	return { statSet = list(c.statSet), part = list(c.mainSkillPart), minion = list(c.mainSkillMinion), minionSkill = list(c.mainSkillMinionSkill) }
end
local function displayStats()
	local r = arr {}
	for _, x in ipairs(build.controls.statBox.list) do
		if x[1] and x[2] then t_insert(r, { l = strip(x[1]):gsub(":$", ""), v = strip(x[2]), c = tostring(x[1]):match("^%^x(%x%x%x%x%x%x)"), b = x.breakdown and type(x.breakdown) == "string" and x.breakdown or nil })
		elseif #r > 0 and not r[#r].sep then t_insert(r, { sep = true }) end
	end
	return r
end
function H.state()
	local spec = build.spec
	local alloc, attrs, sets = arr {}, {}, {}
	for id, n in pairs(spec.allocNodes) do
		t_insert(alloc, id)
		if (n.allocMode or 0) > 0 then sets[tostring(id)] = n.allocMode end
	end
	for id, n in pairs(spec.hashOverrides or {}) do attrs[tostring(id)] = { n = n.dn, sd = arr(copyTable(n.sd or {}, true)), icon = n.icon } end
	local used, asc, _, sockets, w1, w2, w3 = spec:CountAllocNodes()
	local o = build.calcsTab.mainOutput
	local items = {}
	for id, it in pairs(build.itemsTab.items) do items[tostring(id)] = itemData(it) end
	local warn = arr {}
	for _, w in ipairs(build.controls.warnings.lines or {}) do t_insert(warn, strip(w)) end
	local treeSets = arr {}
	for i, s in ipairs(build.treeTab.specList) do t_insert(treeSets, { id = i, title = strip(s.title or "Default"), active = i == build.treeTab.activeSpec or nil }) end
	local it, st, ct = build.itemsTab, build.skillsTab, build.configTab
	local granted = arr {}
	for id in pairs(build.calcsTab.mainEnv.grantedPassives or {}) do t_insert(granted, id) end
	return {
		level = build.characterLevel, class = spec.curClassName, classId = spec.curClassId, asc = spec.curAscendClassName ~= "None" and spec.curAscendClassName or nil, ascId = spec.curAscendClassId,
		treeVersion = spec.treeVersion, main = build.mainSocketGroup,
		wlock = (function() local s = build.itemsTab.slots; for _, g in ipairs({ { "Weapon 1", "Weapon 1 Swap" }, { "Weapon 2", "Weapon 2 Swap" } }) do local a, b = s[g[1]], s[g[2]]; if a and b and (a.selItemId or 0) ~= 0 and a.selItemId == b.selItemId then return true end end return false end)(), nsets = build.itemsTab:GetWeaponSetCount(), wset = build.itemsTab.activeItemSet.weaponSet or 1,
		points = { used = used, asc = asc, w1 = w1, w2 = w2, w3 = w3, extra = o.ExtraPoints or 0, text = strip(build.controls.pointDisplay.str), need = strip(build.controls.pointDisplay.req) },
		m = metrics(o), stats = displayStats(), warnings = warn,
		tree = { alloc = alloc, over = attrs, sets = sets, granted = granted },
		slots = slotsData(), items = items, order = arr(copyTable(it.itemOrderList)),
		trig = (function() local s = build.calcsTab.mainEnv.player.mainSkill; return s and s.infoMessage and { t = strip(s.infoMessage), rate = num(o.SkillTriggerRate), self = (s.infoMessage2 and strip(s.infoMessage2)) or nil } end)(),
		skills = skillsData(), options = optionsData(), notes = build.notesTab and strip(build.notesTab.lastContent or "") or "",
		sets = { tree = treeSets, items = titled(it.itemSetOrderList, it.itemSets, it.activeItemSetId, "Default"), skills = titled(st.skillSetOrderList, st.skillSets, st.activeSkillSetId, "Default"), config = titled(ct.configSetOrderList, ct.configSets, ct.activeConfigSetId, "Default") },
		canUndo = #undo > 0, canRedo = #redo > 0,
	}
end

------------------------------------------------------------------ cambios (con deshacer)
local function xml() return build:SaveDB("code") end
local cur
local function mutate(f, ...)
	hookRage()
	local before = cur or xml()
	-- la habilidad principal se elige por posición: si al cambiar un objeto aparece o desaparece una habilidad que da (como Anchor Drop), hay que seguir a la misma habilidad
	local lista = build.skillsTab and build.skillsTab.socketGroupList
	local mi, mg = build.mainSocketGroup, lista and lista[build.mainSocketGroup]
	local ok, err = pcall(f, ...)
	if ok and mg and build.mainSocketGroup == mi then
		for i, g in ipairs(build.skillsTab.socketGroupList) do if g == mg then build.mainSocketGroup = i break end end
	end
	if ok then ok, err = pcall(frame) end
	if not ok then
		loadBuildFromXML(before, "Happy Exile"); build.abortSave = false
		cur = before
		error(err, 0)
	end
	t_insert(undo, before); if #undo > 60 then table.remove(undo, 1) end
	redo = {}
	cur = xml()
	return H.state()
end
local function load(x)
	hookRage()
	if not x or not x:find("<PathOfBuilding2") then
		if x and x:find("<PathOfBuilding") then error("poe1", 0) end
		error("codigo", 0)
	end
	launch.promptMsg = nil
	loadBuildFromXML(x, "Happy Exile")
	if launch.promptMsg then local m = strip(launch.promptMsg); launch.promptMsg = nil; error("motor: " .. m:sub(1, 300), 0) end
	frame(); frame()
	cur = xml()
end
function H.load(p) load(p.xml); undo, redo = {}, {}; return H.state() end
function H.new(p)
	newBuild(); undo, redo = {}, {}
	build.spec:SelectClass(p.classId or 4)
	if p.ascId then build.spec:SelectAscendClass(p.ascId) end
	build.characterLevel = p.level or 1; build.characterLevelAutoMode = false
	build.controls.characterLevel:SetText(tostring(build.characterLevel))
	-- situación acorde al nivel: penalización de resistencias por acto y enemigo normal durante la campaña
	local lv, ct = build.characterLevel, build.configTab
	local pen = lv < 15 and 0 or lv < 26 and -10 or lv < 37 and -20 or lv < 46 and -30 or lv < 55 and -40 or lv < 65 and -50 or -60
	ct.configSets[ct.activeConfigSetId].input.resistancePenalty = pen
	if lv < 65 then ct.configSets[ct.activeConfigSetId].input.enemyIsBoss = "None" end
	ct:UpdateControls()
	build.spec:AddUndoState(); build.configTab:BuildModList()
	frame(); cur = xml()
	return H.state()
end
function H.xml() return { xml = cur or xml() } end
function H.undo() if #undo > 0 then local c = cur; local x = table.remove(undo); load(x); t_insert(redo, c) end return H.state() end
function H.redo() if #redo > 0 then local c = cur; local x = table.remove(redo); load(x); t_insert(undo, c) end return H.state() end

H.level = function(p) return mutate(function()
	build.characterLevel = math.max(1, math.min(100, m_floor(p.level))); build.characterLevelAutoMode = false
	build.controls.characterLevel:SetText(tostring(build.characterLevel)); build.configTab:BuildModList()
end) end
H.class = function(p) return mutate(function()
	local s = build.spec
	if p.classId and p.classId ~= s.curClassId then
		if p.keep and s:IsClassConnected(p.classId) then s:SelectClass(p.classId) else s:ResetNodes(); s:SelectClass(p.classId) end
	end
	if p.ascId then s:SelectAscendClass(p.ascId) end
	s:AddUndoState()
end) end
H.set = function(p) return mutate(function()
	if p.kind == "tree" then build.treeTab:SetActiveSpec(p.id)
	elseif p.kind == "items" then build.itemsTab:SetActiveItemSet(p.id)
	elseif p.kind == "skills" then build.skillsTab:SetActiveSkillSet(p.id)
	elseif p.kind == "config" then build.configTab:SetActiveConfigSet(p.id) end
end) end

-- iguala tu árbol a otro: quita lo que sobra y coloca cada nodo en su sitio (normal o juego de armas)
H.applyTree = function(p) return mutate(function()
	local s = build.spec
	for _, id in ipairs(p.rm or {}) do
		local n = s.nodes[id]
		if n and n.alloc then s:DeallocNode(n) end
	end
	local pend, hecho = {}, {}
	for _, x in ipairs(p.add or {}) do pend[#pend + 1] = x end
	local n_set = build.itemsTab:GetWeaponSetCount()
	local progreso = true
	while progreso do
		progreso = false
		for k, x in ipairs(pend) do
			if not hecho[k] then
				local n = s.nodes[x.id]
				if not n or n.alloc then hecho[k] = true
				else
					local m = math.floor(tonumber(x.mode) or 0)
					if m < 0 or m > n_set then m = 0 end
					s.allocMode = m
					local ok = pcall(function() if n.path then s:AllocNode(n) end end)
					s.allocMode = 0
					if ok and n.alloc then hecho[k] = true; progreso = true end
				end
			end
		end
	end
	s.allocMode = 0
	s:AddUndoState()
end) end

-- juego de armas activo (con el que se calcula todo)
H.weaponSet = function(p) return mutate(function()
	local it = build.itemsTab
	local s = math.floor(tonumber(p.set) or 1)
	if s < 1 or s > it:GetWeaponSetCount() then error("set", 0) end
	if it.activeItemSet.weaponSet ~= s then it.activeItemSet.weaponSet = s; it:AddUndoState() end
end) end
-- con qué juegos de armas se puede usar una habilidad (según las armas que llevas puestas)
H.setValidity = function(p)
	local g = build.skillsTab.socketGroupList[p.group]
	local r = arr {}
	if not g then return { valid = r } end
	for i = 1, build.itemsTab:GetWeaponSetCount() do
		local ok, v = pcall(build.skillsTab.IsSocketGroupWeaponSetValid, build.skillsTab, g, i)
		r[i] = (not ok) or v ~= false
	end
	return { valid = r }
end

-- árbol
-- juego de armas con el que se coloca el nodo (0 = puntos normales)
local function modoSet(p)
	local m = math.floor(tonumber(p.mode) or 0)
	if m < 0 or m > build.itemsTab:GetWeaponSetCount() then m = 0 end
	return m
end
H.node = function(p) return mutate(function()
	local s = build.spec
	local n = s.nodes[p.id]
	if not n then error("nodo", 0) end
	s.allocMode = modoSet(p)
	local ok, e = pcall(function()
	if p.attr then
		if not n.alloc then s.attributeIndex = p.attr; s:AllocNode(n) end
		s:SwitchAttributeNode(p.id, p.attr); s:BuildAllDependsAndPaths()
	elseif p.variant then
		if not n.alloc then s:AllocNode(n) end
		s:SwitchVariantNode(p.id, p.variant); s:BuildAllDependsAndPaths()
	elseif n.alloc then s:DeallocNode(n)
	else
		if not n.path then error("sincamino", 0) end
		s.attributeIndex = p.pathAttr or s.attributeIndex or 1
		s:AllocNode(n)
		if not n.alloc then error("sincamino", 0) end
	end
	end)
	s.allocMode = 0
	if not ok then error(e, 0) end
	s:AddUndoState()
end) end
H.resetTree = function() return mutate(function() build.spec:ResetNodes(); build.spec:BuildAllDependsAndPaths(); build.spec:AddUndoState() end) end
function H.nodeInfo(p)
	local n = build.spec.nodes[p.id]
	if not n then return {} end
	local r = { id = p.id, alloc = n.alloc or false, path = arr {}, deps = arr {}, sd = arr {} }
	for i, l in ipairs(n.sd or {}) do r.sd[i] = strip(l) end
	if n.options then r.options = arr {}; for i, o in ipairs(n.options) do r.options[i] = { name = o.dn or o.name, effect = o.effectId, sd = arr(copyTable(o.sd or o.stats or {}, true)) } end end
	r.isAttribute, r.isVariant = n.isAttribute, n.isMultipleChoiceVariant
	if n.alloc then
		local set = {}
		for _, d in ipairs(n.depends or {}) do set[d] = true; t_insert(r.deps, d.id) end
		if next(set) and p.delta then local o, b = calc({ removeNodes = set }); r.after, r.before = small(o), small(b) end
	elseif n.path then
		local set = {}
		local sp = build.spec
		sp.allocMode = modoSet(p)
		local okp, ruta = pcall(sp.GetEffectiveAllocationPath, sp, n)
		sp.allocMode = 0
		if not okp then ruta = n.path end
		for _, d in ipairs(ruta or {}) do set[d] = true; t_insert(r.path, d.id) end
		if p.delta then local o, b = calc({ addNodes = set }); r.after, r.before = small(o), small(b) end
	end
	return r
end
-- mejores nodos según un objetivo, por punto gastado
function H.suggestNodes(p)
	local max, want = p.depth or 6, p.goal or "dps"
	local res, best = arr {}, {}
	local f, b = build.calcsTab:GetMiscCalculator()
	local bd, be = dpsOf(b), b.TotalEHP or 1
	for i, id in ipairs(ordenadas(build.spec.nodes)) do
		local n = build.spec.nodes[id]
		if enTrozo(p, i) and not n.alloc and n.path and (n.type == "Notable" or n.type == "Keystone") and (n.pathDist or 99) <= max and (p.soloAsc and n.ascendancyName == build.spec.curAscendClassName or not p.soloAsc and (n.ascendancyName == nil or p.asc)) and (not p.maxCost or #n.path <= p.maxCost) and n.modKey ~= "" then
			local set = {}
			for _, d in ipairs(n.path) do set[d] = true end
			local o = f({ addNodes = set }, true)
			local dd, de = bd > 0 and (dpsOf(o) / bd - 1) or 0, (o.TotalEHP or 0) / math.max(be, 1) - 1
			local score = (want == "dps" and dd or want == "def" and de or (dd + de)) / #n.path
			if score > 0.0005 then t_insert(res, { id = id, name = n.dn, type = n.type, cost = #n.path, dps = dd, ehp = de, score = score }) end
		end
	end
	table.sort(res, function(a, c) return a.score > c.score end)
	local r = arr {}
	for i = 1, math.min(12, #res) do r[i] = res[i] end
	return { list = r }
end

-- objetos
local function parse(raw, rarity)
	local item = new("Item"):Item(raw, rarity)
	if not item.base then error("objeto", 0) end
	item:NormaliseQuality(); item:BuildModList()
	return item
end
local function validSlots(item)
	local r = {}
	for _, s in ipairs(build.itemsTab.orderedSlots) do
		local ok, shown = pcall(s.IsShown, s)
		local arma = s.slotName:match("^Weapon %d$") or s.slotName:match("^Weapon %d Swap$") -- las armas se pueden poner en los dos juegos aunque ahora se vea el otro
		if build.itemsTab:IsItemValidForSlot(item, s.slotName) and ((s.nodeId and build.spec.allocNodes[s.nodeId]) or (not s.nodeId and ((ok and shown) or arma))) then t_insert(r, s) end
	end
	return r
end
function H.tryItem(p)
	local item = p.id and build.itemsTab.items[p.id] or parse(p.raw)
	local r = { item = itemData(item), slots = arr {} }
	local f, b = build.calcsTab:GetMiscCalculator()
	for i, s in ipairs(validSlots(item)) do
		if i > 8 then break end
		local o = f({ repSlotName = s.slotName, repItem = item }, true)
		t_insert(r.slots, { slot = s.slotName, current = s.selItemId ~= 0 and s.selItemId or nil, after = small(o), before = small(b) })
	end
	r.before = small(b)
	return r
end
local WGROUPS = { { "Weapon 1", "Weapon 1 Swap" }, { "Weapon 2", "Weapon 2 Swap" } }
local function setLinked(slot, id)
	local it = build.itemsTab
	local s = it.slots[slot]; local before = s.selItemId or 0
	for _, g in ipairs(WGROUPS) do
		if g[1] == slot or g[2] == slot then
			for _, n in ipairs(g) do local o = it.slots[n]; if o and n ~= slot and before ~= 0 and o.selItemId == before then o:SetSelItemId(id) end end
		end
	end
	s:SetSelItemId(id)
end
H.equip = function(p) return mutate(function()
	local it = build.itemsTab
	local item = p.id and it.items[p.id] or parse(p.raw)
	if not item.id then it:AddItem(item, true); it:PopulateSlots() end
	local slot = p.slot
	if not slot and not p.store then
		local v = validSlots(item)
		for _, s in ipairs(v) do if s.selItemId == 0 then slot = s.slotName break end end
		slot = slot or (v[1] and v[1].slotName)
	end
	if slot then setLinked(slot, item.id) end
	it:PopulateSlots(); it:AddUndoState()
end) end
H.unequip = function(p) return mutate(function() setLinked(p.slot, 0); build.itemsTab:PopulateSlots(); build.itemsTab:AddUndoState() end) end
H.lockWeapons = function(p) return mutate(function()
	local it = build.itemsTab
	for _, g in ipairs(WGROUPS) do
		local a, b = it.slots[g[1]], it.slots[g[2]]
		if a and b then
			if p.on then
				local id = (a.selItemId or 0) ~= 0 and a.selItemId or b.selItemId or 0
				if (p.from == 2 and (b.selItemId or 0) ~= 0) then id = b.selItemId end
				if (p.from == 1 and (a.selItemId or 0) ~= 0) then id = a.selItemId end
				a:SetSelItemId(id); b:SetSelItemId(id)
			elseif (a.selItemId or 0) ~= 0 and a.selItemId == b.selItemId then
				local src = it.items[b.selItemId]
				if src then local cp = parse(src.raw); it:AddItem(cp, true); it:PopulateSlots(); b:SetSelItemId(cp.id) end
			end
		end
	end
	it:PopulateSlots(); it:AddUndoState()
end) end
H.deleteItem = function(p) return mutate(function() build.itemsTab:DeleteItem(build.itemsTab.items[p.id]) end) end
H.editItem = function(p) return mutate(function()
	local it = build.itemsTab
	local item = parse(p.raw); item.id = p.id
	it:AddItem(item, true); it:PopulateSlots(); it:AddUndoState()
end) end
-- runas de un objeto: huecos, las puestas y las que se le pueden poner
function H.runes(p)
	local it = build.itemsTab; local item = it.items[p.id]
	if not item then return { sockets = 0, cur = arr {}, list = arr {} } end
	local n = item.itemSocketCount or 0
	local list, cur = arr {}, arr {}
	if n > 0 then
		for _, r in ipairs(it:GetValidRunesForItem(item)) do
			local ls = arr {}
			for _, l in ipairs(r.lines or {}) do ls[#ls + 1] = strip(l) end
			list[#list + 1] = { name = r.name, lines = ls, req = r.req, limit = r.limit }
		end
	end
	for i = 1, n do cur[i] = (item.runes and item.runes[i]) or "None" end
	return { sockets = n, cur = cur, list = list }
end
H.setRune = function(p) return mutate(function()
	local it = build.itemsTab; local item = it.items[p.id]
	if not item then error("objeto", 0) end
	item.runes = item.runes or {}
	for i = #item.runes + 1, item.itemSocketCount or 0 do item.runes[i] = "None" end
	item.runes[p.i] = p.name
	item:UpdateRunes(); item:BuildAndParseRaw()
	local nu = parse(item:BuildRaw()); nu.id = p.id
	it:AddItem(nu, true); it:PopulateSlots(); it:AddUndoState()
end) end
function H.itemRaw(p) local i = build.itemsTab.items[p.id]; return { raw = i and i:BuildRaw() } end
-- efecto de quitar cada pieza: dice qué aporta cada una
function H.itemWorth()
	local f, b = build.calcsTab:GetMiscCalculator()
	local r = {}
	for _, s in ipairs(build.itemsTab.orderedSlots) do
		if (s.selItemId or 0) ~= 0 and (MAIN[s.slotName] or s.nodeId) and not s.slotName:find("Swap") and not s.slotName:find("Set 3") then
			r[s.slotName] = small(f({ repSlotName = s.slotName }, true))
		end
	end
	return { base = small(b), without = r }
end
local uniqueCache
function H.uniques()
	if uniqueCache then return uniqueCache end
	local l = arr {}
	for name, item in pairs(main.uniqueDB.list) do
		if item.base and not (item.base.hidden) then
			-- esta lista se leyó antes de añadir las equivalencias: se vuelve a leer lo que faltaba
			for _, ml in ipairs(item.explicitModLines or {}) do
				if ml.extra then local ok, it = pcall(function() return new("Item"):Item(item:BuildRaw()) end); if ok and it and it.base then item = it end break end
			end
			local d = itemData(item)
			t_insert(l, { name = item.title or d.name, base = item.baseName, type = item.type, level = d.level, lines = d.lines, raw = item:BuildRaw() })
		end
	end
	table.sort(l, function(a, b) return a.name < b.name end)
	uniqueCache = { list = l }
	return uniqueCache
end

-- habilidades
local gemCache
function H.gems()
	if gemCache then return gemCache end
	local l = arr {}
	for id, g in pairs(data.gems) do
		local e = g.grantedEffect
		if e and not e.hideFromSideBar and not g.uniqueTriggered and (g.Tier or 1) > 0 and not e.fromItem and not e.fromTree and not g.name:find("DNT") and not g.name:find("%[") then
			local t = arr {}
			t_insert(l, { id = id, eff = e.id, name = g.name, support = e.support and true or nil, color = e.color, tags = g.tagString, tier = g.Tier, desc = e.description and strip(e.description) or nil, lineage = g.isLineage or nil, lvl = e.levels and e.levels[1] and e.levels[1].levelRequirement })
		end
	end
	table.sort(l, function(a, b) return a.name < b.name end)
	gemCache = { list = l }
	return gemCache
end
local function newGem(id)
	local g = data.gems[id]
	if not g then error("gema", 0) end
	local lvl, e = g.naturalMaxLevel or 20, g.grantedEffect
	if not e.support then while lvl > 1 and e.levels[lvl] and (e.levels[lvl].levelRequirement or 0) > build.characterLevel do lvl = lvl - 1 end end
	return { nameSpec = g.name, gemId = id, skillId = g.grantedEffectId, level = lvl, quality = 0, enabled = true, enableGlobal1 = true, enableGlobal2 = true, count = 1, corruptLevel = 0, corrupted = false, statSet = {}, statSetCalcs = {}, skillMinionSkillStatSetIndexLookup = {}, skillMinionSkillStatSetIndexLookupCalcs = {} }
end
H.skill = function(p) return mutate(function()
	local st = build.skillsTab
	local list = st.socketGroupList
	local g = p.group and list[p.group]
	local a = p.action
	if a == "addGroup" then
		local ng = { label = "", enabled = true, gemList = { newGem(p.gem) }, mainActiveSkill = 1, mainActiveSkillCalcs = 1 }
		t_insert(list, ng); st:ProcessSocketGroup(ng)
		if #list == 1 or p.main then build.mainSocketGroup = #list end
	elseif not g then error("grupo", 0)
	elseif a == "removeGroup" then
		table.remove(list, p.group)
		if build.mainSocketGroup >= p.group then build.mainSocketGroup = math.max(1, build.mainSocketGroup - (build.mainSocketGroup == p.group and 0 or 1)) end
		if build.mainSocketGroup > #list then build.mainSocketGroup = math.max(1, #list) end
	elseif a == "main" then build.mainSocketGroup = p.group; if p.skill then g.mainActiveSkill = p.skill end
	elseif a == "toggle" then g.enabled = not g.enabled
	elseif a == "wset" then
		-- juegos de armas en los que se usa la habilidad (siempre queda al menos uno)
		local n = build.itemsTab:GetWeaponSetCount()
		if st:IsSocketGroupWeaponSetLocked(g) or g.forcedBoth then error("bloqueado", 0) end
		local sets = {}
		for i = 1, 3 do sets[i] = g["set" .. i] ~= false end
		sets[p.set] = p.on and true or false
		local any = false
		for i = 1, n do any = any or sets[i] end
		if not any then error("alMenosUno", 0) end
		for i = 1, 3 do g["set" .. i] = sets[i] end
	elseif a == "full" then g.includeInFullDPS = not g.includeInFullDPS
	elseif a == "addGem" then
		local n = newGem(p.gem)
		local meta = false
		for _, x in ipairs(g.gemList) do if x.gemData and x.gemData.tags and x.gemData.tags.meta then meta = true end end
		t_insert(g.gemList, n)
		local e = data.gems[p.gem] and data.gems[p.gem].grantedEffect
		if meta and e and not e.support then
			-- una habilidad metida en una gema meta es la que hace el daño: pasa a ser la que se calcula
			st:ProcessSocketGroup(g); build.buildFlag = true; frame()
			for i, s in ipairs(g.displaySkillList or {}) do if s.activeEffect.srcInstance == n or s.activeEffect.grantedEffect == e then g.mainActiveSkill = i end end
		end
	elseif a == "replaceGem" then g.gemList[p.gemIndex] = newGem(p.gem)
	elseif a == "removeGem" then table.remove(g.gemList, p.gemIndex)
	elseif a == "gem" then
		local x = g.gemList[p.gemIndex]
		if p.level then x.level = p.level end
		if p.quality then x.quality = p.quality end
		if p.enabled ~= nil then x.enabled = p.enabled end
	elseif a == "option" then
		local s = g.displaySkillList[g.mainActiveSkill or 1].activeEffect
		local src = s.srcInstance
		if p.key == "statSet" then src.statSet = src.statSet or {}; src.statSet[s.grantedEffect.id] = p.value
		elseif p.key == "part" then src.skillPart = p.value
		elseif p.key == "minion" then src.skillMinion = build.controls.mainSkillMinion.list[p.value].minionId
		elseif p.key == "minionSkill" then src.skillMinionSkill = p.value end
	end
	if g and a ~= "removeGroup" then st:ProcessSocketGroup(g) end
	st:AddUndoState()
end) end
-- habilidades que se pueden meter en una gema meta, según las reglas de la propia gema
function H.metaFits(p)
	local g = build.skillsTab.socketGroupList[p.group]
	local sup = {}
	for _, x in ipairs(g and g.gemList or {}) do
		local d = x.gemData
		if d and d.tags and d.tags.meta then for _, e in ipairs(d.additionalGrantedEffects or {}) do if e.support then t_insert(sup, e) end end end
	end
	local r = arr {}
	if #sup == 0 then return { list = r, all = true } end
	local actor = {}; actor.enemy = { player = actor }
	for id, gem in pairs(data.gems) do
		local e = gem.grantedEffect
		if e and not e.support and not (gem.tags and gem.tags.meta) then
			for _, s in ipairs(sup) do
				local ok, fits = pcall(calcLib.canGrantedEffectSupportActiveSkill, s, { actor = actor, activeEffect = { grantedEffect = e, gemData = gem, srcInstance = {} }, skillTypes = e.skillTypes, skillFlags = {}, minionSkillTypes = e.minionSkillTypes })
				if not ok then error(fits, 0) end
				if fits then t_insert(r, id) break end
			end
		end
	end
	return { list = r }
end
-- prueba cada gema de apoyo compatible en el grupo y ordena por mejora
function H.suggestSupports(p)
	local st = build.skillsTab
	local g = st.socketGroupList[p.group]
	if not g then return { list = arr {} } end
	local skill = (g.displaySkillList or {})[g.mainActiveSkill or 1] or (g.displaySkillList or {})[1]
	if not skill then return { list = arr {} } end
	local oldMain = build.mainSocketGroup
	build.mainSocketGroup = p.group
	local base = calcs_out and nil
	local function eval() wipeGlobalCache(); local env = build.calcsTab.calcs.buildOutput(build, "CALCULATOR"); local o = env.player.output; return (o.CombinedDPS or 0) + (o.Minion and o.Minion.CombinedDPS or 0), o end
	local ok, b = pcall(eval)
	local sobre = false
	if not ok or b <= 0 then
		-- la habilidad no hace daño por sí sola: se mide cómo cambia el daño de tu habilidad principal
		build.mainSocketGroup = oldMain; sobre = true
		ok, b = pcall(eval)
	end
	local have, res = {}, arr {}
	for _, x in ipairs(g.gemList) do have[x.nameSpec] = true end
	do
		for i, id in ipairs(ordenadas(data.gems)) do
			local gem = data.gems[id]
			local e = gem.grantedEffect
			if enTrozo(p, i) and e and e.support and not have[gem.name] and not gem.uniqueTriggered and (gem.Tier or 1) > 0 and not (gem.isLineage and not p.lineage) and calcLib.canGrantedEffectSupportActiveSkill(e, skill) then
				local inst = newGem(id)
				local idx = p.replace or (#g.gemList + 1)
				local prev = g.gemList[idx]
				g.gemList[idx] = inst
				st:ProcessSocketGroup(g)
				local ok2, d = false, 0
				if ok and b > 0 then ok2, d = pcall(eval) end
				g.gemList[idx] = prev
				if p.all or (ok2 and d > b * 1.001) then t_insert(res, { id = id, name = gem.name, gain = ok2 and d / b - 1 or nil, color = e.color, tags = gem.tagString, desc = e.description and strip(e.description) }) end
			end
		end
	end
	st:ProcessSocketGroup(g)
	build.mainSocketGroup = oldMain
	wipeGlobalCache(); frame()
	table.sort(res, function(a, c) if (a.gain or -9) ~= (c.gain or -9) then return (a.gain or -9) > (c.gain or -9) end return a.name < c.name end)
	local r = arr {}
	for i = 1, math.min(p.all and 400 or p.limit or 15, #res) do r[i] = res[i] end
	return { list = r, noDamage = sobre, none = not (ok and b > 0) }
end

-- configuración
function H.config(p)
	local ct = build.configTab
	local set = ct.configSets[ct.activeConfigSetId]
	ct.toggleConfigs = p and p.all or false
	local r, section = arr {}, "General"
	for _, v in ipairs(require("Modules.ConfigOptions")) do
		if v.section then section = v.section
		elseif v.var and v.type and v.var ~= "customMods" then
			local c = ct.varControls[v.var]
			local ok, shown = pcall(function() return c and c.shown() end)
			if ok and (shown or set.input[v.var] ~= nil and set.input[v.var] ~= v.defaultState) then
				local ok2, tip = pcall(function() return c.tooltipText and (type(c.tooltipText) == "function" and c.tooltipText() or c.tooltipText) end)
				local list
				if v.list then list = arr {}; for i, o in ipairs(v.list) do list[i] = { v = o.val, l = strip(o.label) } end end
				local ph = set.placeholder[v.var]
				local val = set.input[v.var]
				if val == nil and v.type == "list" and v.defaultIndex then val = v.list[v.defaultIndex].val end
				t_insert(r, { var = v.var, type = v.type, label = strip(v.label), section = section, value = val, ph = ph, list = list, tip = ok2 and type(tip) == "string" and strip(tip) or nil })
			end
		end
	end
	ct.toggleConfigs = false
	local custom = {}
	for _, b in ipairs(set.customModsList or {}) do if b.text and b.text ~= "" then t_insert(custom, b.text) end end
	return { list = r, custom = #custom > 0 and table.concat(custom, "\n") or set.input.customMods or "" }
end
H.setConfig = function(p) return mutate(function()
	local ct = build.configTab
	local set = ct.configSets[ct.activeConfigSetId]
	if p.var == "customMods" then
		set.customModsList = { { title = "Default", text = p.value or "", enabled = true } }
		set.input.customMods = nil
		pcall(ct.UpdateCustomModsControls, ct)
	else set.input[p.var] = p.value end
	ct:UpdateControls(); ct:BuildModList(); ct:AddUndoState()
end) end

-- desglose de una estadística
function H.breakdown(p)
	local env = build.calcsTab.calcsEnv
	-- el desglose usa la habilidad principal
	build.calcsTab.input.skill_number = build.mainSocketGroup
	env = build.calcsTab.calcs.buildOutput(build, "CALCS")
	local bd = env.player.breakdown or {}
	local key = p.key
	local b = bd[key]
	if not b and key:find("%.") then local a, c = key:match("^(.-)%.(.+)$"); b = bd[a] and bd[a][c] end
	if not b and bd.MainHand then b = bd.MainHand[key] end
	local r = { lines = arr {}, mods = arr {} }
	if type(b) == "table" then for _, l in ipairs(b) do if type(l) == "string" then t_insert(r.lines, strip(l)) end end end
	for _, name in ipairs(p.mods or {}) do
		for _, ty in ipairs({ "BASE", "INC", "MORE", "OVERRIDE" }) do
			local ok, rows = pcall(function() return env.player.modDB:Tabulate(ty, env.player.mainSkill and env.player.mainSkill.skillCfg, name) end)
			for _, row in ipairs(ok and rows or {}) do
				local src = row.mod.source or "?"
				local kind, rest = src:match("^(%a+):(.*)$")
				local label = rest or src
				if kind == "Tree" then local n = build.spec.nodes[tonumber(rest)]; label = n and n.dn or rest
				elseif kind == "Item" then label = rest:gsub("^%d+:", "") end
				t_insert(r.mods, { type = ty, value = num(tonumber(row.value)), kind = kind, from = strip(label) })
			end
		end
	end
	return r
end
H.notes = function(p) return mutate(function()
	build.notesTab.lastContent = p.text; build.notesTab.controls.edit:SetText(p.text)
end) end
------------------------------------------------------------------ gráficos y consejos
local function quick()
	wipeGlobalCache()
	local o = build.calcsTab.calcs.buildOutput(build, "CALCULATOR").player.output
	local d = (o.CombinedDPS or 0) + (o.Minion and o.Minion.CombinedDPS or 0)
	if d <= 0 then d = o.CombinedAvg or o.AverageDamage or 0 end
	return d, o.TotalEHP or 0, o
end
local function gain(d, e, d0, e0) return { dps = d0 > 0 and d / d0 - 1 or (d > 0 and 1 or 0), ehp = e0 > 0 and e / e0 - 1 or 0 } end
-- ejecuta f con la configuración cambiada y la deja como estaba
local function withConfig(changes, f)
	local ct = build.configTab
	local input, old = ct.configSets[ct.activeConfigSetId].input, {}
	for k, v in pairs(changes) do old[k] = { input[k] }; if v == "nil" then input[k] = nil else input[k] = v end end
	ct:BuildModList()
	local r = { pcall(f) }
	for k in pairs(changes) do input[k] = old[k][1] end
	ct:BuildModList()
	if r[1] then return r[2], r[3], r[4] end
end
local TYPES = { "Physical", "Fire", "Cold", "Lightning", "Chaos" }
function H.charts()
	local r = { types = {}, dots = {}, skills = arr {}, enemies = arr {}, supports = arr {}, slots = arr {}, sources = {} }
	local env = build.calcsTab.mainEnv
	local o = env.player.output
	local src = o
	if o.Minion and (o.CombinedDPS or 0) <= 0 then src = o.Minion; r.minion = true end
	local hands = {}
	for _, h in ipairs({ "MainHand", "OffHand" }) do if type(src[h]) == "table" and (src[h].TotalDPS or src[h].AverageHit) then t_insert(hands, src[h]) end end
	if #hands == 0 then hands[1] = src end
	for _, t in ipairs(TYPES) do
		local v = 0
		for _, h in ipairs(hands) do
			local cc = math.min(1, (h.CritChance or src.CritChance or 0) / 100)
			v = v + (h[t .. "HitAverage"] or 0) * (1 - cc) + (h[t .. "CritAverage"] or 0) * cc
		end
		r.types[t] = num(v / #hands) or 0
	end
	r.hitDPS = num(src.TotalDPS) or 0
	-- conversiones y daño añadido de la habilidad principal, para poder explicar el gráfico
	r.conv, r.gain = arr {}, arr {}
	local sk = env.player.mainSkill
	if sk and sk.skillModList and not r.minion then
		local ml, cfg = sk.skillModList, sk.weapon1Cfg or sk.skillCfg
		for _, b in ipairs(TYPES) do
			local g = 0
			for _, a in ipairs(TYPES) do
				local ele = a == "Fire" or a == "Cold" or a == "Lightning"
				local c = ml:Sum("BASE", cfg, "DamageConvertTo" .. b, a .. "DamageConvertTo" .. b, ele and "ElementalDamageConvertTo" .. b or nil)
				if a ~= b and c > 0 then t_insert(r.conv, { a = a, b = b, v = math.min(100, c) }) end
				g = math.max(g, ml:Sum("BASE", cfg, a .. "DamageGainAs" .. b, "DamageGainAs" .. b, ele and "ElementalDamageGainAs" .. b or nil))
			end
			if g > 0 then t_insert(r.gain, { b = b, v = g }) end
		end
	end
	for _, k in ipairs({ "BleedDPS", "IgniteDPS", "PoisonDPS", "TotalDot", "DecayDPS", "ImpaleDPS", "CausticGroundDPS", "BurningGroundDPS" }) do if (src[k] or 0) > 0 then r.dots[k] = num(src[k]) end end
	for _, s in ipairs(o.SkillDPS or {}) do t_insert(r.skills, { name = strip(s.name), dps = num((s.dps or 0) * (s.count or 1)) }) end
	local d0, e0 = quick()
	for _, e in ipairs({ "None", "Boss", "Pinnacle", "Uber" }) do
		local d, h, oo = withConfig({ enemyIsBoss = e }, quick)
		if d then t_insert(r.enemies, { id = e, dps = num(d), hits = num(oo.TotalNumberOfHits), ehp = num(h) }) end
	end
	local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
	if g then
		for i, x in ipairs(g.gemList) do
			local ge = x.grantedEffect or (x.gemData and x.gemData.grantedEffect)
			if ge and ge.support and x.enabled then
				x.enabled = false
				local ok, d = pcall(quick)
				x.enabled = true
				if ok then t_insert(r.supports, { name = x.nameSpec, i = i, share = d > 0 and d0 / d - 1 or 0 }) end
			end
		end
	end
	wipeGlobalCache(); frame()
	local f, b = build.calcsTab:GetMiscCalculator()
	local bd = dpsOf(b)
	for _, s in ipairs(build.itemsTab.orderedSlots) do
		if (s.selItemId or 0) ~= 0 and (MAIN[s.slotName] or s.nodeId) and not s.slotName:find("Swap") and not s.slotName:find("Set 3") then
			local w = f({ repSlotName = s.slotName }, true)
			local wd = dpsOf(w)
			t_insert(r.slots, { slot = s.slotName, item = s.selItemId, dps = wd > 0 and bd / wd - 1 or (bd > 0 and 1 or 0), ehp = (w.TotalEHP or 0) > 0 and (b.TotalEHP or 0) / w.TotalEHP - 1 or 0 })
		end
	end
	return r
end
-- qué da más a esta build: añade un modificador típico de equipo y mide
local SEEK = {
	{ "+100 to maximum Life", "def" }, { "+60 to maximum Energy Shield", "def" }, { "10% increased maximum Life", "def" }, { "40% increased maximum Energy Shield", "def" }, { "+300 to Armour", "def" }, { "+300 to Evasion Rating", "def" },
	{ "+35% to Fire Resistance", "def" }, { "+35% to Cold Resistance", "def" }, { "+35% to Lightning Resistance", "def" }, { "+20% to Chaos Resistance", "def" }, { "+12% to all Elemental Resistances", "def" },
	{ "+1 to Level of all Skills", "off" }, { "+1 to Level of all Spell Skills", "off" }, { "+1 to Level of all Melee Skills", "off" }, { "+1 to Level of all Projectile Skills", "off" }, { "+1 to Level of all Minion Skills", "off" },
	{ "15% increased Attack Speed", "off" }, { "15% increased Cast Speed", "off" }, { "40% increased Critical Hit Chance", "off" }, { "40% increased Critical Hit Chance for Spells", "off" }, { "25% increased Critical Damage Bonus", "off" },
	{ "40% increased Physical Damage", "off" }, { "40% increased Spell Damage", "off" }, { "40% increased Elemental Damage", "off" }, { "40% increased Fire Damage", "off" }, { "40% increased Cold Damage", "off" }, { "40% increased Lightning Damage", "off" }, { "40% increased Chaos Damage", "off" }, { "40% increased Projectile Damage", "off" }, { "40% increased Melee Damage", "off" }, { "40% increased Area Damage", "off" }, { "40% increased Attack Damage", "off" }, { "Minions deal 40% increased Damage", "off" },
	{ "Adds 15 to 25 Physical Damage to Attacks", "off" }, { "Adds 20 to 35 Fire Damage to Attacks", "off" }, { "Adds 18 to 30 Cold Damage to Attacks", "off" }, { "Adds 3 to 55 Lightning Damage to Attacks", "off" }, { "Damage Penetrates 10% of Enemy Elemental Resistances", "off" }, { "+200 to Accuracy Rating", "off" }, { "40% increased Magnitude of Poison you inflict", "off" }, { "40% increased Magnitude of Bleeding you inflict", "off" }, { "40% increased Ignite Magnitude", "off" },
	{ "+30 to Strength", "att" }, { "+30 to Dexterity", "att" }, { "+30 to Intelligence", "att" }, { "+100 to maximum Mana", "att" },
}
function H.seek()
	local d0, e0 = quick()
	local r = arr {}
	for _, x in ipairs(SEEK) do
		local mods, extra = modLib.parseMod(x[1])
		if mods and not extra then
			for _, m in ipairs(mods) do build.configTab.modList:AddMod(modLib.setSource(m, "Custom")) end
			local ok, d, e = pcall(quick)
			build.configTab:BuildModList()
			if ok then local g = gain(d, e, d0, e0); if g.dps > 0.002 or g.ehp > 0.002 then t_insert(r, { mod = x[1], kind = x[2], dps = g.dps, ehp = g.ehp }) end end
		end
	end
	wipeGlobalCache(); frame()
	return { list = r }
end
-- efecto de activar (o quitar) cada condición que afecta a la build
function H.effects()
	local ct = build.configTab
	local input = ct.configSets[ct.activeConfigSetId].input
	local d0, e0 = quick()
	local r = {}
	for _, v in ipairs(require("Modules.ConfigOptions")) do
		if v.var and v.type == "check" and not v.var:find("^quest") then
			local c = ct.varControls[v.var]
			local ok, shown = pcall(function() return c and c.shown() end)
			if ok and (shown or input[v.var]) then
				local on = input[v.var] and true or false
				local d, e = withConfig({ [v.var] = not on }, quick)
				if d then
					if on then r[v.var] = gain(d0, e0, d, e) else r[v.var] = gain(d, e, d0, e0) end
				end
			end
		end
	end
	wipeGlobalCache(); frame()
	return { fx = r }
end
-- cuánto aporta cada modificador de un objeto a la build: se quita de uno en uno y se mide
function H.modWorth(p)
	local item = p.id and build.itemsTab.items[p.id] or parse(p.raw)
	local slot = p.slot
	if not slot then local v = validSlots(item); for _, s in ipairs(v) do if s.selItemId == item.id then slot = s.slotName end end; slot = slot or (v[1] and v[1].slotName) end
	local r = arr {}
	if not slot then return { list = r } end
	local raw = item:BuildRaw()
	local f = build.calcsTab:GetMiscCalculator()
	local b = f({ repSlotName = slot, repItem = item }, true)
	local bd = dpsOf(b)
	for i, ml in ipairs(item.explicitModLines) do
		local c = parse(raw)
		if c.explicitModLines[i] then
			table.remove(c.explicitModLines, i); c:BuildModList()
			local ok, o = pcall(f, { repSlotName = slot, repItem = c }, true)
			if ok then
				local d = dpsOf(o)
				local _, txt = pcall(itemLib.formatModLine, ml)
				t_insert(r, { t = strip(txt), dps = d > 0 and bd / d - 1 or (bd > 0 and 1 or 0), ehp = (o.TotalEHP or 0) > 0 and (b.TotalEHP or 0) / o.TotalEHP - 1 or 0,
					res = ((b.FireResistTotal or 0) - (o.FireResistTotal or 0)) + ((b.ColdResistTotal or 0) - (o.ColdResistTotal or 0)) + ((b.LightningResistTotal or 0) - (o.LightningResistTotal or 0)) + ((b.ChaosResistTotal or 0) - (o.ChaosResistTotal or 0)),
					move = (b.EffectiveMovementSpeedMod or 1) - (o.EffectiveMovementSpeedMod or 1), life = (b.Life or 0) - (o.Life or 0), mana = (b.ManaRegenRecovery or 0) - (o.ManaRegenRecovery or 0), spirit = (b.Spirit or 0) - (o.Spirit or 0) })
			end
		end
	end
	return { list = r, slot = slot }
end
-- build a partir del formato oficial del juego (.build); solo se aplica lo que toca al nivel pedido
local function sinMarcas(t)
	t = tostring(t or ""):gsub("\r", "")
	for _ = 1, 12 do local n; t, n = t:gsub("<[^<>{}]+>%s*{([^{}]*)}", "%1"); if n == 0 then break end end
	return (t:gsub("<[^<>{}]+>", ""):gsub("[{}]", ""))
end
local function rango(v)
	if type(v) == "number" then return v, 100 end
	if type(v) == "table" then return tonumber(v[1]) or 1, tonumber(v[2]) or 100 end
	return 1, 100
end
local function cosa(v) if type(v) == "string" then return { id = v } end return type(v) == "table" and v or {} end
local gemaJuego
-- las guías usan el identificador del juego, que no siempre es la clave del motor
local function gemaDe(id)
	if not gemaJuego then
		gemaJuego = {}
		local function mejor(a, b) local x, y = data.gems[a], data.gems[b]; local h1, h2 = x.grantedEffect and x.grantedEffect.hideFromSideBar and 1 or 0, y.grantedEffect and y.grantedEffect.hideFromSideBar and 1 or 0; if h1 ~= h2 then return h1 < h2 end; return a < b end
		for k, d in pairs(data.gems) do if d.gameId and d.grantedEffect and (not gemaJuego[d.gameId] or mejor(k, gemaJuego[d.gameId])) then gemaJuego[d.gameId] = k end end
	end
	local k = gemaJuego[id] or data.gems[id] and id
	return k, k and data.gems[k]
end
local baseCache
local function objetoDeTexto(t)
	local ls = {}
	for l in (t .. "\n"):gmatch("(.-)\n") do l = l:gsub("^[%s%-•*]+", ""):gsub("%s+$", ""); if l ~= "" then t_insert(ls, l) end end
	if not baseCache then baseCache = {}; for n in pairs(data.itemBasesByName) do baseCache[n:lower()] = n end end
	for i = 1, math.min(2, #ls) do for _, u in ipairs(H.uniques().list) do if u.name == ls[i] then return u.raw, 9 end end end
	local base
	for i = 1, math.min(4, #ls) do
		local s = ls[i]:gsub("^Rarity:.*", "")
		base = base or baseCache[s:lower()]
		if not base then for w in s:gmatch("[^,:/%(%)]+") do base = base or baseCache[w:gsub("^%s+", ""):gsub("%s+$", ""):lower()] end end
	end
	if not base then return nil end
	local raw = { "Rarity: RARE", ls[1]:lower() ~= base:lower() and #ls[1] < 45 and not ls[1]:find("%d") and ls[1] or base, base, "Implicits: 0" }
	for _, l in ipairs(ls) do
		local m = l:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", function(a, b) return tostring(m_floor((tonumber(a) + tonumber(b)) / 2 + .5)) end)
		if m:lower() ~= base:lower() and m:find("%d") or m:find(" ") then
			local ok, list, extra = pcall(modLib.parseMod, m)
			if ok and list and #list > 0 and not extra then t_insert(raw, m) end
		end
	end
	return table.concat(raw, "\n"), #raw - 4
end
function H.guide(p)
	local g, lv = p.g, p.level or 90
	newBuild(); undo, redo = {}, {}
	local spec, tree = build.spec, build.spec.tree
	local a = g.ascendancy or ""
	local m = tree.internalAscendNameMap[a] or tree.ascendNameMap[a]
	local class = m and m.classId or tree.classNameMap[a] or tree.classNameMap[(a:gsub("%d.*$", ""))]
	if not class then error("guia", 0) end
	build.characterLevel = lv; build.characterLevelAutoMode = false; build.controls.characterLevel:SetText(tostring(lv))
	local byId = {}
	for id, n in pairs(tree.nodes) do if n.stringId then byId[n.stringId] = id end end
	local list, ws, pas, perdidos = {}, {}, arr {}, 0
	for _, x in ipairs(g.passives or {}) do
		x = cosa(x); local id, lo, hi = byId[x.id], rango(x.level_interval)
		if id then
			t_insert(pas, { id = id, lo = lo, hi = hi, ws = x.weapon_set, t = x.additional_text and sinMarcas(x.additional_text) or nil })
			if lo <= lv and lv <= hi then t_insert(list, id); ws[id] = tonumber(x.weapon_set) or 0 end
		else perdidos = perdidos + 1 end
	end
	spec:ImportFromNodeList(nil, class, m and m.ascendClassId or 0, 0, list, ws, {}, {}, nil)
	spec:AddUndoState()
	-- habilidades
	local st, ski, mejor, main = build.skillsTab, arr {}, -1, 1
	local function nivel(x, e) local n = tonumber((sinMarcas(x.additional_text)):match("[Ll]evel (%d+)")); if n and e.levels and e.levels[n] then return n end end
	for _, x in ipairs(g.skills or {}) do
		x = cosa(x); local k, d = gemaDe(x.id); local lo, hi = rango(x.level_interval)
		if d then
			local sup, ng = arr {}, { label = "", enabled = true, gemList = {}, mainActiveSkill = 1, mainActiveSkillCalcs = 1 }
			local gi = newGem(k); gi.level = nivel(x, d.grantedEffect) or gi.level; t_insert(ng.gemList, gi)
			for _, y in ipairs(x.support_skills or {}) do
				y = cosa(y); local k2, e = gemaDe(y.id); local l2, h2 = rango(y.level_interval)
				if e then
					t_insert(sup, { id = k2, name = e.name, color = e.grantedEffect.color, tier = e.Tier, lo = l2, hi = h2, t = y.additional_text and sinMarcas(y.additional_text) or nil })
					if l2 <= lv and lv <= h2 then local s = newGem(k2); s.level = nivel(y, e.grantedEffect) or s.level; t_insert(ng.gemList, s) end
				end
			end
			t_insert(ski, { id = k, name = d.name, color = d.grantedEffect.color, eff = d.grantedEffect.id, lo = lo, hi = hi, t = x.additional_text and sinMarcas(x.additional_text) or nil, sup = sup })
			if lo <= lv and lv <= hi then
				t_insert(st.socketGroupList, ng); st:ProcessSocketGroup(ng)
				local pt = #ng.gemList - ((d.tagString or ""):find("Persistent") and 20 or 0)
				if pt > mejor then mejor, main = pt, #st.socketGroupList end
			end
		end
	end
	build.mainSocketGroup = main
	-- equipo: los únicos por su nombre; lo demás, si el texto trae una base y modificadores que se entiendan
	local inv, por, obj, con = {}, {}, arr {}, 0
	for s, v in pairs(data.buildFileInventorySlotMap) do inv[v.id .. ":" .. (v.slot_x or 0)] = s end
	for _, x in ipairs(g.inventory_slots or {}) do
		local slot, lo, hi = inv[tostring(x.inventory_id) .. ":" .. (tonumber(x.slot_x) or 0)], rango(x.level_interval)
		if slot then
			local t = x.additional_text and sinMarcas(x.additional_text) or nil
			local e = { slot = slot, lo = lo, hi = hi, u = x.unique_name, t = t }
			local raw, n
			if x.unique_name then for _, u in ipairs(H.uniques().list) do if u.name == x.unique_name then raw, n, e.base = u.raw, 9, u.base break end end end
			if not raw and t then raw, n = objetoDeTexto(t) end
			e.raw = raw; e.n = n
			t_insert(obj, e)
			if raw and n > 0 and lo <= lv and lv <= hi and (not por[slot] or por[slot].lo <= lo) then por[slot] = e end
		end
	end
	for slot, e in pairs(por) do
		pcall(function()
			local item = parse(e.raw); build.itemsTab:AddItem(item, true); build.itemsTab:PopulateSlots()
			if build.itemsTab:IsItemValidForSlot(item, slot) then build.itemsTab.slots[slot]:SetSelItemId(item.id); e.ok = true; con = con + 1 end
		end)
	end
	build.itemsTab:PopulateSlots(); build.itemsTab:AddUndoState(); build.configTab:BuildModList()
	frame(); frame(); cur = xml()
	local r = H.state()
	r.guide = { name = g.name, author = g.author, link = g.link, desc = g.description and sinMarcas(g.description) or nil, passives = pas, skills = ski, items = obj, lost = perdidos, worn = con }
	return r
end
function H.exportGuide(p) return { json = require("Modules.BuildExportPoE2").Export(build, { name = p.name, author = "Happy Exile" }, { specIndex = build.treeTab.activeSpec, skillSetId = build.skillsTab.activeSkillSetId, itemSetId = build.itemsTab.activeItemSetId }) } end
-- cuánto ganaría la build si a un objeto se le añadiera cada uno de estos modificadores
function H.tryMods(p)
	local item = parse(p.raw)
	local slot = p.slot
	if not slot then local v = validSlots(item); slot = v[1] and v[1].slotName end
	local r = arr {}
	if not slot then return { list = r } end
	local f = build.calcsTab:GetMiscCalculator()
	local function m(raw)
		local ok, o = pcall(function() return f({ repSlotName = slot, repItem = parse(raw) }, true) end)
		if not ok then return nil end
		local res = 0
		for _, e in ipairs({ "Fire", "Cold", "Lightning", "Chaos" }) do res = res + math.min(o[e .. "ResistTotal"] or 0, 75) end
		return { d = dpsOf(o), e = o.TotalEHP or 0, res = res, mv = o.EffectiveMovementSpeedMod or 1, sp = o.Spirit or 0, mn = o.ManaRegenRecovery or 0 }
	end
	local b = m(p.raw)
	if not b then return { list = r } end
	for i, t in ipairs(p.adds) do
		local o = m(p.raw .. "\n" .. t)
		r[i] = o and { dps = b.d > 0 and o.d / b.d - 1 or (o.d > 0 and 1 or 0), ehp = b.e > 0 and o.e / b.e - 1 or 0, res = o.res - b.res, move = o.mv - b.mv, spirit = o.sp - b.sp, mana = o.mn - b.mn } or {}
	end
	return { list = r, slot = slot }
end
-- cambia varias opciones a la vez; solo toca las que existen para esta build
H.setMany = function(p) return mutate(function()
	local ct = build.configTab
	local input = ct.configSets[ct.activeConfigSetId].input
	for _, c in ipairs(p.list) do
		local ctl = ct.varControls[c.var]
		local ok, shown = pcall(function() return ctl and ctl.shown() end)
		if c.force or (ok and shown) or c.value == false then
			if c.value == false then input[c.var] = nil else input[c.var] = c.value end
		end
	end
	ct:UpdateControls(); ct:BuildModList(); ct:AddUndoState()
end) end
H.ping = function() return { ok = true } end

newBuild(); pcall(frame)
io.stderr:write("LISTO\n")
local hechos = 0
-- Atiende una petición (una línea JSON) y devuelve la respuesta (una línea JSON) y la petición.
local function atender(line)
	local q = json.decode(line)
	local ok, res
	if q and H[q.cmd] then ok, res = xpcall(function() return H[q.cmd](q.p or {}) end, function(e) if type(e) == "string" and e:find("%.lua:%d") then io.stderr:write(debug.traceback(e), "\n") end return e end)
	else ok, res = false, "comando" end
	local s
	if ok then
		local ok2, enc = pcall(json.encode, { ok = true, r = res })
		s = ok2 and enc or json.encode({ ok = false, e = tostring(enc) })
	else s = json.encode({ ok = false, e = tostring(res) }) end
	return (s:gsub("[\r\n]", " ")), q
end
-- la limpieza va después de contestar, para que no se note
local function limpiar(q)
	hechos = hechos + 1
	if hechos % 30 == 0 or q and (q.cmd == "load" or q.cmd == "guide") then collectgarbage("collect") end
end
-- En el navegador no se puede esperar a una línea: el programa que aloja el motor llama a estas dos funciones.
if HAPPY_REACTOR then HAPPY_ATENDER, HAPPY_LIMPIAR = atender, limpiar; return end
out:write('{"ready":true}\n'); out:flush()
for line in io.stdin:lines() do
	local s, q = atender(line)
	out:write(s, "\n"); out:flush()
	limpiar(q)
end
