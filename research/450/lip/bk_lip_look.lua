-- Claude 2026-11-23: look around the 640 room from the float: C-Left presses, screenshot after each, log camera yaw.
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'look.csv','w')); o:write('i,camyaw,campitch,camx,camy,camz,shot\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  while emu.framecount()<P0 do emu.frameadvance() end
  movie.stop()
  local function st(keys,n) for i=1,n do local p={} for _,k in ipairs(keys) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=0,['Y Axis']=0},1); emu.frameadvance() end end
  for i=0,16 do
    if i>0 then st({os.getenv('BTN') or 'C Left'},2); end
    st({},40)
    local sh=string.format('look%02d.png',i); client.screenshot(OUT..sh)
    o:write(string.format('%d,%.2f,%.2f,%.1f,%.1f,%.1f,%s\n',i,f(0x280CE4),f(0x280CE0),f(0x280CD0),f(0x280CD4),f(0x280CD8),sh)); o:flush()
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
