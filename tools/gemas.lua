package.path=package.path..";../runtime/lua/?.lua;../runtime/lua/?/init.lua" dofile("HeadlessWrapper.lua") local t={} 
for id,g in pairs(data.gems) do if g.grantedEffect and g.grantedEffect.icon then t[id]=g.grantedEffect.icon end end
local f=io.open((os.getenv("DEST") or "datos").."/gemas_iconos.json","w") f:write(require("dkjson").encode(t)) f:close()
