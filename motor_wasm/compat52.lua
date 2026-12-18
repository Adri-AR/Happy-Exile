-- Pone, sobre Lua 5.2, lo que el motor espera encontrar en LuaJIT.
jit = { opt = { start = function() end }, version = "LuaJIT 2.1", os = "Windows", arch = "x64", status = function() return false end, on = function() end, off = function() end, flush = function() end }
local fmt = string.format
string.format = function(f, ...)
	local ok, r = pcall(fmt, f, ...)
	if ok then return r end
	local f2 = f:gsub("%%(%-?%d*)[di]", "%%%1.0f")
	return fmt(f2, ...)
end
