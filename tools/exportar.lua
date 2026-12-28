-- Genera datos/arbol.json y datos/crafteo_base.json a partir de Path of Building 2.
package.path = package.path .. ";../runtime/lua/?.lua;../runtime/lua/?/init.lua"
arg = arg or {}
local DEST = os.getenv("DEST")
dofile("HeadlessWrapper.lua") newBuild()
local json = require("dkjson")
local function arr(t) return setmetatable(t, { __jsontype = "array" }) end
local function save(n, t) local f = io.open(DEST .. "/" .. n, "w"); f:write(json.encode(t)); f:close() end
local tree = build.spec.tree
-- árbol
local nodes, edges, seen, types = arr {}, arr {}, {}, {}
local r1 = function(v) return math.floor(v * 10 + .5) / 10 end
for id, n in pairs(build.spec.nodes) do
	local t = tree.nodes[id]
	if t and t.x and t.type ~= "OnlyImage" then
		local sd = arr {} for i, l in ipairs(t.sd or {}) do sd[i] = l end
		local e = { i = id, x = r1(t.x), y = r1(t.y), t = t.type, n = t.dn, s = sd, c = t.icon, a = t.ascendancyName, g = t.group and t.g, at = t.isAttribute, un = t.unlockConstraint and arr(copyTable(t.unlockConstraint.nodes, true)), mc = t.isMultipleChoiceOption, mv = t.isMultipleChoiceVariant, fr = t.isFreeAllocate, cs = t.classesStart and arr(copyTable(t.classesStart, true)) }
		if t.options then e.o = arr {} for i, o in ipairs(t.options) do local s = arr {} for j, l in ipairs(o.stats or o.sd or {}) do s[j] = l end e.o[i] = { n = o.name or o.dn, s = s, e = o.effectId, u = o.unlockedBy and arr(copyTable(o.unlockedBy, true)) } end end
		-- ascendencias que cambian algunos nodos de otra (la Abyssal Lich sobre la Lich): su nombre, efecto e icono
		if t.isSwitchable and t.options then
			for k, o in pairs(t.options) do
				if type(k) == "string" and o.ascendancyName and (o.name or o.stats or o.icon) then
					local sd2 = arr {} for i, l in ipairs(o.stats or t.sd or {}) do sd2[i] = l end
					e.ov = e.ov or {}
					e.ov[k] = { n = o.name or t.dn, s = sd2, c = o.icon or t.icon }
				end
			end
		end
		nodes[#nodes + 1] = e
	end
end
-- Igual que Path of Building: el arco puede venir de la órbita de la conexión (cualquier par de nodos) o del centro del grupo
local function centro(c, n1, n2)
	local conn
	for _, k in pairs(n1.connections or {}) do if k.id == n2.id then conn = k break end end
	if conn and conn.orbit ~= 0 and tree.orbitRadii[math.abs(conn.orbit) + 1] then
		local r = tree.orbitRadii[math.abs(conn.orbit) + 1] * (tree.scaleImage or 1)
		local dx, dy = n2.x - n1.x, n2.y - n1.y
		local dist = math.sqrt(dx * dx + dy * dy)
		if dist < r * 2 then
			local perp = math.sqrt(r * r - dist * dist / 4) * (conn.orbit > 0 and 1 or -1)
			return n1.x + dx / 2 + perp * (dy / dist), n1.y + dy / 2 - perp * (dx / dist)
		end
	end
	if n1.group and n1.group == n2.group then return n1.group.x * (tree.scaleImage or 1), n1.group.y * (tree.scaleImage or 1) end
end
for _, c in pairs(tree.connectors) do
	local a, b = c.nodeId1, c.nodeId2
	local n1, n2 = tree.nodes[a], tree.nodes[b]
	if n1 and n2 and n1.type ~= "OnlyImage" and n2.type ~= "OnlyImage" then
		local e = arr { a, b }
		if c.type ~= "LineConnector" then local cx, cy = centro(c, n1, n2); if cx then e[3] = r1(cx); e[4] = r1(cy) end end
		local k = math.min(a, b) .. ":" .. math.max(a, b) .. ":" .. tostring(e[3]) .. ":" .. tostring(e[4])
		if not seen[k] then seen[k] = true; edges[#edges + 1] = e end
	end
end
local sprites = { file = {}, icons = {} }
-- Imágenes del árbol: PoB2 (desde 0.27) las guarda como texturas DDS con capas. Aquí se apuntan las que hacen falta;
-- tools/arte.py las decodifica, monta las hojas skills.webp y frame.webp y rellena sprites.icons en arbol.json.
local f = loadfile("TreeData/1_0/tree.lua")()
local FRAMES = {}
for _, k in ipairs { "PSSkillFrame", "PSSkillFrameHighlighted", "PSSkillFrameActive", "NotableFrameUnallocated", "NotableFrameCanAllocate", "NotableFrameAllocated", "KeystoneFrameUnallocated", "KeystoneFrameCanAllocate", "KeystoneFrameAllocated", "JewelFrameUnallocated", "JewelFrameCanAllocate", "JewelFrameAllocated" } do FRAMES[k] = true end
local arteArbol = { icons = {}, frames = {}, clases = {} }
for file, m in pairs(f.ddsCoords or {}) do
	local w = tonumber(file:match("^skills_(%d+)_"))
	if w then
		for k, v in pairs(m) do
			local cur = arteArbol.icons[k]
			if not cur or w > cur[3] then
				if type(v) == "number" then arteArbol.icons[k] = { file, v, w }
				elseif type(v) == "table" then arteArbol.icons[k] = { file, v[5], w, v[1], v[2], v[3], v[4] } end
			end
		end
	elseif file:find("^group%-background") then
		for k, v in pairs(m) do if FRAMES[k] and type(v) == "table" then arteArbol.frames[k] = { file, v[1], v[2], v[3], v[4], v[5] } end end
	end
end
local fondos = {}
for file, m in pairs(f.ddsCoords or {}) do
	if file:find("^ascendancy%-background_1500") then for k, v in pairs(m) do if type(v) == "number" then fondos[k] = { file, v } end end end
end
for _, c in pairs(tree.classes) do
	if c.background and fondos[c.background.image] then arteArbol.clases[c.name] = fondos[c.background.image] end
	for _, a in pairs(c.ascendancies or {}) do if a.name and a.background and fondos[a.background.image] then arteArbol.clases[a.name] = fondos[a.background.image] end end
end
save("arbol_arte.json", arteArbol)
local classes = arr {}
for id, c in pairs(tree.classes) do
	local l = arr {}
	for i, a in pairs(c.classes) do if i > 0 then local bg = a.background; l[#l + 1] = { id = i, name = a.name, int = a.internalId, rep = a.replace } end end
	classes[#classes + 1] = { id = id, name = c.name, asc = l, str = c.base_str, dex = c.base_dex, int = c.base_int, start = c.startNodeId }
end
save("arbol.json", { nodes = nodes, edges = edges, sprites = sprites, classes = classes })
print("nodos", #nodes, "conexiones", #edges)
-- crafteo
local pools, poolKey, bases = arr {}, {}, arr {}
local mods = {}
local function peso(item, m)
	for i, k in ipairs(m.weightKey) do if item.base.tags[k] and not k:find("^genesis_tree") then return m.weightVal[i] end end
	return 0
end
local skip = { Flask = true, Charm = true, ["Transcendent Limb"] = true, ["Fishing Rod"] = true, Tincture = true, Trap = true }
local function addMod(set, id, m)
	if not mods[id] then
		local l = arr {} for i, s in ipairs(m) do l[i] = s end
		local tg = arr {} for i, s in ipairs(m.modTags or {}) do tg[i] = s end
		mods[id] = { t = m.type == "Prefix" and "p" or m.type == "Suffix" and "s" or nil, n = m.affix, g = m.group, l = m.level, x = l, tg = tg }
	end
	set[#set + 1] = id
end
for bid, b in pairs(data.itemBases) do
	if not skip[b.type] and b.tags and not b.hidden and not b.tags.demigods and not b.tags.not_for_sale and not (b.name or ""):find("DNT") and not (b.name or ""):find("^Rune[fm]") then
		local item = new("Item"):Item("Rarity: NORMAL\n" .. b.name .. "\nItem Level: 82")
		if item.base and item.affixes then
			local ids = arr {}
			for id, m in pairs(item.affixes) do
				if (m.type == "Prefix" or m.type == "Suffix") and peso(item, m) > 0 and m.affix ~= "" then ids[#ids + 1] = id end
			end
			local des = arr {}
			for id, m in pairs(LoadModule("Data/ModVeiled")) do
				if (m.type == "Prefix" or m.type == "Suffix") and peso(item, m) > 0 then des[#des + 1] = id; end
			end
			table.sort(ids) table.sort(des)
			if #ids > 0 then
				local k = b.type .. "|" .. table.concat(ids, ",") .. "|" .. table.concat(des, ",")
				if not poolKey[k] then
					local l1, l2 = arr {}, arr {}
					for _, id in ipairs(ids) do addMod(l1, id, item.affixes[id]) end
					for _, id in ipairs(des) do addMod(l2, id, LoadModule("Data/ModVeiled")[id]) end
					pools[#pools + 1] = { type = b.type, sub = b.subType, mods = l1, des = l2 }
					poolKey[k] = #pools - 1
				end
				local tg = arr {} for t in pairs(b.tags) do tg[#tg + 1] = t end
				local imp = arr {} for l in (b.implicit or ""):gmatch("[^\n]+") do imp[#imp + 1] = l end
				bases[#bases + 1] = { n = b.name, t = b.type, st = b.subType, p = poolKey[k], l = b.req and b.req.level or 1, imp = imp, tg = tg, ar = b.armour and (b.armour.ArmourBaseMax or b.armour.Armour), ev = b.armour and b.armour.Evasion, es = b.armour and b.armour.EnergyShield, id = bid }
			end
		end
	end
end
local ess = arr {}
for id, e in pairs(data.essences) do local m = {} for k, v in pairs(e.mods) do m[k] = v; local x = data.itemMods.Item[v] or (data.itemMods.Exclusive or {})[v] if x then addMod({}, v, x) end end ess[#ess + 1] = { n = e.name, ty = e.type, l = e.tierLevel, m = m, id = id } end
-- modificadores que no salen al craftear con orbes: los de Verisium (aleación) y los de sangre (conquistadores)
local esp = arr {}
local function addEsp(tipo, m)
	if m.type ~= "Prefix" and m.type ~= "Suffix" then return end
	local l = arr {} for i, t in ipairs(m) do l[i] = t end
	esp[#esp + 1] = { k = tipo, s = m.type == "Prefix" and "p" or "s", x = l }
end
for _, m in pairs(LoadModule("Data/ModBloodmarked")) do addEsp("blood", m) end
for _, m in pairs(data.itemMods.Item) do if m.affix == "Verisium" then addEsp("alloy", m) end end
table.sort(esp, function(a, b) return (a.x[1] or "") < (b.x[1] or "") end)
save("crafteo_base.json", { pools = pools, bases = bases, mods = mods, essences = ess, esp = esp })
print("bases", #bases, "grupos", #pools, "esencias", #ess)
local miss = 0 for _, e in ipairs(ess) do for k, v in pairs(e.m) do if not mods[v] then miss = miss + 1 if miss < 6 then print("falta", e.n, k, v) end end end end print("mods de esencia sin datos", miss)
for k in pairs(data.itemMods) do io.write(k, " ") end print()
