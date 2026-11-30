-- Claude 2026-11-19: per-frame TRACE of the C-Up dive dump (bk_cup_twdump.lua input sequence) for the emulator-free port.
-- Same start as bk_cup_twdump.lua (movie frame 3056, or CUP_START savestate + trot entry), same twirl / camera taps / dive / pause search.
-- Pass 1 finds the dive pause frame (as the dump does); pass 2 replays from the start with every frame logged in the bk_76_trace.lua
-- format (+ column fp = RAM 0x8037E5E4..0x8037E700, the first-person camera block) -> CUP_OUT/trace-<variant>.csv; row 0 = the start state.
-- Swim stick held CUP_TR_R frames (default 160), then 80 neutral frames. No-lag patch.
local OUT=os.getenv('CUP_OUT'); local LIST=os.getenv('CUP_LIST'); local TRR=tonumber(os.getenv('CUP_TR_R') or '160')
local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function hx(a,n) local t={} for i=0,n-1,4 do t[#t+1]=string.format('%08x',memory.read_u32_be(a+i,D)) end return table.concat(t) end
local TR=nil; local TFR=0
local function row(sx,sy,b) TR:write(string.format('%d,%d,%d,%s,%d,%d,%08x,%08x,%08x,%08x,%08x,%08x,%08x,%08x,%08x,%08x,%02x,%s,%s,%s,%s,%s\n',TFR,sx,sy,b,u(0x37F2B8),u(0x275478),
      u(0x37CF70),u(0x37CF74),u(0x37CF78),u(0x37CE88),u(0x37CE8C),u(0x37CE90),u(0x37D060),u(0x37D064),u(0x37DB34),u(0x280CE4),memory.readbyte(0x37E3C4,D),
      hx(0x37E310,0x2D4),hx(0x280CC0,0x30),hx(0x37C9E0,0x20),hx(0x37C800,0x1400),hx(0x37E5E4,0x11C))) end
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance()
  if TR then TFR=TFR+1; local b='' for _,k in ipairs(keys or {}) do b=b..k..';' end; row(sx,sy,b) end end
local function key(q) return string.format('%08X%08X%08X%08X%08X%08X%08X',memory.read_u32_be(0x37CF70,D),memory.read_u32_be(0x37CF74,D),memory.read_u32_be(0x37CF78,D),memory.read_u32_be(0x37CE8C,D),memory.read_u32_be(0x37D064,D),memory.read_u32_be(0x280CE4,D),u(0x37DB34)) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  if os.getenv('CUP_START') and os.getenv('CUP_START')~='' then for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('CUP_START'))
  else while emu.framecount()<3352 do emu.frameadvance(); if emu.framecount()==3056 then movie.stop(); break end end end
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  if os.getenv('CUP_START') and os.getenv('CUP_START')~='' then
    for i=1,21 do step(0,0,{'Z'}) end; for i=1,5 do step(0,0,{'Z','C Left'}) end; for i=1,53 do step(0,0,{'Z'}) end end
  local B0=memorysavestate.savecorestate()
  local CAM=os.getenv('CUP_CAM') or ''; local RD=(os.getenv('CUP_RD')=='1') and {'R'} or {}
  for l in io.lines(OUT..LIST) do
    local d,F,SK=l:match('(%a) (%d+) ?(%a*)'); if d then F=tonumber(F); if SK=='' then SK='UR' end; local name=d..F..SK
    local SX=(SK=='UL') and -80 or ((SK=='UR') and 80 or 0); local SY=(SK=='U') and 127 or 80
    local function pre()
      step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); for i=1,60 do step(0,0,{'Z'}) end
      if d~='N' then local sx=(d=='L') and -128 or 127
        for i=1,F-1 do step(sx,0,{'Z'}) end; step(sx,0,{'Z','Start'})
        for i=1,40 do step(0,0,{'Z'}) end; for i=1,6 do step(0,0,{'Z','Start'}) end end
      for i=1,64 do step(0,0,{'Z'}) end
      step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); for i=1,266 do step(0,0,{'Z'}) end
      if CAM~='' then for kk,nn in CAM:gmatch('([^:;]+):(%d+)') do for k=1,tonumber(nn) do for i=1,3 do step(0,0,{'Z',kk}) end; for i=1,20 do step(0,0,{'Z'}) end end; for i=1,60 do step(0,0,{'Z'}) end end
        for i=1,340 do step(0,0,{'Z'}) end end
      step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); step(0,0,{'Z'}); for i=1,120 do step(0,-128,{'Z'}) end end
    local function divein(p) step(0,-128,{'Z','C Up'}); step(0,-128,{'Z','C Up'}); for i=3,p-1 do step(0,-128,{'Z'}) end
      for i=1,6 do step(0,-128,{'Z','Start'}) end; for i=1,40 do step(SX,SY,{}) end; for i=1,6 do step(SX,SY,{'Start'}) end end
    TR=nil; memorysavestate.loadcorestate(B0); pre(); local A=memorysavestate.savecorestate(); local PB=nil
    for p=3,11 do memorysavestate.loadcorestate(A); divein(p); local mn=1e9; for i=1,150 do step(SX,SY,{}); local y=f(0x37CF74); if y<mn then mn=y end end
      if PB==nil and mn<-500 and f(0x37CF74)<-300 and f(0x37CF78)<-1300 then PB=p end end
    pcall(memorysavestate.removestate,A)
    local P=PB or 4
    memorysavestate.loadcorestate(B0); TR=assert(io.open(OUT..'trace-'..name..'.csv','w')); TFR=0
    TR:write('frame,sx,sy,keys,upd,gt,x,y,z,vx,vy,vz,yaw,yawI,state,vpyaw,camstate,cammod,viewport,zonesel,player,fp\n'); row(0,0,'start')
    pre(); local nPre=TFR; divein(P); local f0=TFR
    for i=1,TRR do step(SX,SY,RD) end; for i=1,80 do step(0,0,{}) end
    TR:close(); TR=nil
    local h=io.open(OUT..'trace-'..name..'.txt','w'); h:write(string.format('variant %s cam %s rd %s pause frame %s nPre %d f0 %d R %d\n',name,CAM,os.getenv('CUP_RD') or '0',tostring(PB),nPre,f0,TRR)); h:close()
  end end
end,debug.traceback)
local h=io.open(OUT..'done-'..LIST:gsub('[^%w]','')..'.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close()
client.exit()
