-- Claude 2026-11-23: does the timer parity at the last pause (at the surface, before the Up+Z swim to the lip) decide spot 134 / 143, and can
-- the paused screen show it (Banjo's shadow on the pool floor is drawn only on one parity while he is high above the floor)?
-- From the movie's paused state: unpause, wait k frames, pause again (Start 2 frames), screenshot after 40 frames, then the original swim.
-- Env: OUTD NPAUSE
local OUT=os.getenv('OUTD')..'/'; local N=tonumber(os.getenv('NPAUSE'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function st(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
local o=assert(io.open(OUT..'parity.csv','w')); o:write('k,gt_at_pause,shot,landing_x,landing_y,landing_z\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  while emu.framecount()<N do emu.frameadvance() end
  movie.stop(); local P0=memorysavestate.savecorestate()
  local function swim() for i=1,10 do st(0,127,{'Z'}) end; st(0,127,{'Z','Start'}); st(0,127,{'Z','Start'}); for i=1,351 do st(0,127,{'Z'}) end
    st(0,127,{'Z','Start'}); st(0,127,{'Z','Start'}); for i=1,4 do st(0,127,{'Z'}) end; for i=1,11 do st(0,0,{}) end; st(0,0,{'Start'}); st(0,0,{'Start'}); for i=1,300 do st(0,0,{}) end end
  for k=-1,15 do
    memorysavestate.loadcorestate(P0)
    if k>=0 then st(0,0,{'Start'}); st(0,0,{'Start'}); for i=1,60+k do st(0,0,{}) end; st(0,0,{'Start'}); st(0,0,{'Start'}); for i=1,40 do st(0,0,{}) end end
    local g=u(0x275478); local sh=string.format('pause-k%d.png',k); client.screenshot(OUT..sh)
    swim(); o:write(string.format('%d,%d,%s,%.6f,%.6f,%.6f\n',k,g,sh,f(0x37CF70),f(0x37CF74),f(0x37CF78))); o:flush()
  end
  -- unpaused: two consecutive updates at the surface
  memorysavestate.loadcorestate(P0); st(0,0,{'Start'}); st(0,0,{'Start'}); for i=1,80 do st(0,0,{}) end
  for j=1,4 do local g=u(0x275478); repeat st(0,0,{}) until u(0x275478)~=g; client.screenshot(OUT..string.format('live-u%d-gt%d.png',j,u(0x275478))) end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
