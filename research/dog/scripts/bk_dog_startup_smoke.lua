local p='E:/banjo/research/dog/cache-check-20261025/smoke.txt'
local f=assert(io.open(p,'w'))
f:write('LuaStarted true\n')
f:write('ROM ',tostring(gameinfo.getromhash()),'\n')
f:close()
client.exit()
