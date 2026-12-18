-- Genera una caché completa de modificadores ya interpretados (Data/ModCache.lua) para que el motor arranque antes.
-- Se ejecuta con LuaJIT en la carpeta src de Path of Building 2: luajit cache_mods.lua <archivo de salida>
-- No deja cambios en Path of Building: el archivo original se restaura.
package.path = package.path .. ";../runtime/lua/?.lua;../runtime/lua/?/init.lua"
local salida = assert(arg[1], "falta el archivo de salida")
local function lee(p) local f = assert(io.open(p, "rb")); local s = f:read("*a"); f:close(); return s end
local function escribe(p, s) local f = assert(io.open(p, "wb")); f:write(s); f:close() end
local original = lee("Data/ModCache.lua")
local ok, err = pcall(function()
	dofile("HeadlessWrapper.lua")
	local main = __mainObject__.main
	-- además de lo que se usa al arrancar, todos los modificadores posibles de los objetos (como hace PoB al regenerarla)
	local saved = main.defaultItemAffixQuality
	main.defaultItemAffixQuality = 0.5
	for cat, mods in pairs(data.itemMods) do
		if cat ~= "Item" and cat ~= "Runes" then
			for _, mod in pairs(mods) do
				for _, line in pairs(mod.tradeHashes or {}) do modLib.parseMod(itemLib.applyRange(table.concat(line, " "), 0.5)) end
			end
		end
	end
	main.defaultItemAffixQuality = saved
	main:SaveModCache()
end)
local nueva = lee("Data/ModCache.lua")
escribe("Data/ModCache.lua", original)
assert(ok, err)
escribe(salida, nueva)
io.stderr:write("caché de modificadores: " .. select(2, nueva:gsub("\nc%[", "")) .. " líneas\n")
