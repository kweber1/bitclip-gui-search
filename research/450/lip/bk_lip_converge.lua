-- Claude 2026-11-23: the user's 450ws route lands on the red-eye lip at spot 134 or 143; the two movies are the same inputs one game update
-- apart (timer parity). Play the movie to the pause before the last swim (Up+Z), then try other last-swim inputs and, from the original landing,
-- untimed walks along the lip, and log where Banjo ends up. Same script for both movies; compare the two outputs.
-- Env: OUTD, NPAUSE (movie frame of the paused state before the Up+Z hold), DT2 (1 = console timing patch)
local OUT=os.getenv('OUTD')..'/'; local N=tonumber(os.getenv('NPAUSE'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function st(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
local function pos() return string.format('%.6f,%.6f,%.6f,%.4f,%X,%d',f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),u(0x37DB34),u(0x275478)) end
local o=assert(io.open(OUT..'converge.csv','w')); o:write('test,x,y,z,facing,state,gt\n')
local function rec(name) o:write(name..','..pos()..'\n'); o:flush() end
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  while emu.framecount()<N do emu.frameadvance() end
  movie.stop()
  if os.getenv('DT2')=='1' then local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  rec('paused-start')
  local P0=memorysavestate.savecorestate()
  -- the original last swim (movie rows): stick+buttons 10 frames in the pause, Start 2 (unpause), hold 351, Start 2 (pause), hold 4, neutral 11, Start 2, neutral 300
  local function swim(name,sx,sy,keys)
    memorysavestate.loadcorestate(P0)
    for i=1,10 do st(sx,sy,keys) end; local k2={} for _,k in ipairs(keys) do k2[#k2+1]=k end; k2[#k2+1]='Start'
    st(sx,sy,k2); st(sx,sy,k2); for i=1,351 do st(sx,sy,keys) end; st(sx,sy,k2); st(sx,sy,k2); for i=1,4 do st(sx,sy,keys) end
    for i=1,11 do st(0,0,{}) end; st(0,0,{'Start'}); st(0,0,{'Start'}); for i=1,300 do st(0,0,{}) end
    rec(name) end
  swim('swim Up+Z (original)',0,127,{'Z'})
  client.screenshot(OUT..'landing-original.png')
  local L0=memorysavestate.savecorestate()
  swim('swim Up',0,127,{})
  swim('swim Up-Right+Z',90,90,{'Z'}); swim('swim Up-Left+Z',-90,90,{'Z'})
  swim('swim Up-Right',90,90,{}); swim('swim Up-Left',-90,90,{})
  swim('swim Up+Z+B',0,127,{'Z','B'})
  -- from the original landing: walk along the lip with a full notch until still (or 600 frames), with and without Z (crouch)
  local N8={{'U',0,127},{'UR',90,90},{'R',127,0},{'DR',90,-90},{'D',0,-128},{'DL',-90,-90},{'L',-128,0},{'UL',-90,90}}
  for _,z in ipairs({{},{'Z'}}) do for _,d in ipairs(N8) do
    memorysavestate.loadcorestate(L0); local px,pz=f(0x37CF70),f(0x37CF78); local still=0
    for i=1,600 do st(d[2],d[3],z); local x,zz=f(0x37CF70),f(0x37CF78); if x==px and zz==pz then still=still+1 else still=0 end; px,pz=x,zz; if still>=40 then break end end
    for i=1,100 do st(0,0,{}) end
    rec('walk '..d[1]..(#z>0 and ' +Z' or '')..' from the landing') end end
  -- Talon Trot (Z + C-Left) then each notch
  for _,d in ipairs(N8) do
    memorysavestate.loadcorestate(L0); for i=1,21 do st(0,0,{'Z'}) end; for i=1,5 do st(0,0,{'Z','C Left'}) end; for i=1,53 do st(0,0,{'Z'}) end
    local px,pz=f(0x37CF70),f(0x37CF78); local still=0
    for i=1,600 do st(d[2],d[3],{'Z'}); local x,zz=f(0x37CF70),f(0x37CF78); if x==px and zz==pz then still=still+1 else still=0 end; px,pz=x,zz; if still>=40 then break end end
    for i=1,100 do st(0,0,{'Z'}) end
    rec('trot '..d[1]..' from the landing') end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
