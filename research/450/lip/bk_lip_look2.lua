-- Claude 2026-11-23: (A) look at the tunnel waterfall (C-Left x6), shoot 60 updates; (B) turn back (C-Right x6), log yaw;
-- (C) first-person view (C-Up) look-around shots.
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'look2.csv','w')); o:write('part,i,gt,camyaw,campitch,state,shot\n')
local function log(p,i,sh) o:write(string.format('%s,%d,%d,%.4f,%.4f,%X,%s\n',p,i,u(0x275478),f(0x280CE4),f(0x280CE0),u(0x37DB34),sh or '')); o:flush() end
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  while emu.framecount()<P0 do emu.frameadvance() end
  movie.stop(); local S=memorysavestate.savecorestate()
  local function st(keys,n,sx,sy) for i=1,n do local p={} for _,k in ipairs(keys) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx or 0,['Y Axis']=sy or 0},1); emu.frameadvance() end end
  log('start',0)
  for i=1,6 do st({'C Left'},2); st({},30) end; st({},40)
  for i=0,119 do st({},1); local sh=string.format('wf%03d.png',i); client.screenshot(OUT..sh); log('wf',i,sh) end
  for i=1,6 do st({'C Right'},2); st({},30) end; st({},60); log('back',0)
  memorysavestate.loadcorestate(S)
  st({'C Up'},2); st({},40); client.screenshot(OUT..'fp00.png'); log('fp',0,'fp00.png')
  local moves={{0,80,20},{0,80,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20},{0,-80,20},{80,0,20},{80,0,20},{80,0,20},{80,0,20}}
  for i,m in ipairs(moves) do st({},m[3],m[1],m[2]); st({},10); local sh=string.format('fp%02d.png',i); client.screenshot(OUT..sh); log('fp',i,sh) end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
