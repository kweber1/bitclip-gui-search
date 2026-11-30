-- Claude 2026-11-01: NTSC (US 1.0) 640 tunnel per-VI dump for checking the swim76 GPU model at NTSC dt (validation only).
-- Setup as bk_76_ntsc.lua (warp to MAP 76, moves = all but Dive). Then for each case: teleport under the flat roof at (X0,-445,Z0),
-- let the game's water entry start the swim, neutral charge until VY >= VT, then hold stick (SX,SY) up to 900 VI. Dump every VI.
local OUT='E:/banjo/research/rbb-lobby/claude-ntsc-hold-20261101/'
local SRC='E:/banjo/research/ntsc/us10-start.State'
local D='RDRAM'
local function f(a)return memory.readfloat(a,true,D)end
local function u(a)return memory.read_u32_be(a,D)end
local function b(a)return memory.read_u8(a,D)end
local function wf(a,v)memory.writefloat(a,v,true,D)end
local POS,VEL,STATE,INWATER=0x37C5A0,0x37C4B8,0x37D164,0x37BF61
local GS,MAPID,LEARNED=0x37E8E0,0x37E8F5,0x37C3A0
local POS_COPIES={0x37C5A0,0x37C5B0,0x37C218,0x37C228,0x37C020}
local FIELDS={0x37C5A0,0x37C5A4,0x37C5A8,0x37C4B8,0x37C4BC,0x37C4C0,0x37C694,0x37D96C,0x37C4F0,0x37C690,0x37D9B8,0x37D9C0,0x37D960,0x37DBE4,0x37D9CC}
local proof=assert(io.open(OUT..'proof.txt','w'))
local function note(s) proof:write(s..'\n'); proof:flush() end
local function step(sx,sy)
  local p={A=false,B=false,Z=false,Start=false,L=false,R=false,['C Up']=false,['C Down']=false,['C Left']=false,['C Right']=false}
  joypad.set(p,1); joypad.setanalog({['X Axis']=sx or 0,['Y Axis']=sy or 0},1); emu.frameadvance() end
local function place(x,y,z) for _,p in ipairs(POS_COPIES) do wf(p,x);wf(p+4,y);wf(p+8,z) end;wf(VEL,0);wf(VEL+4,0);wf(VEL+8,0) end
local CASES={{-6.843744,-1341.443491,3550,77,-21},{0,-1345,3500,0,-80},{5,-1335,3600,-70,-70},{-3,-1350,3400,60,60}}
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(client.speedmode,6400)
  savestate.load(SRC); step(0,0)
  note(string.format('loaded: mode %d map %X rom %s',u(GS+4),b(MAPID),gameinfo.getromhash() or '?'))
  memory.write_u8(GS+0x15,0x76,D);memory.write_u8(GS+0x16,1,D);memory.write_u8(GS+0x17,1,D)
  memory.write_u8(GS+0x18,0,D);memory.write_u8(GS+0x19,0,D);memory.write_u8(GS+0x14,1,D)
  local ready=false
  for i=1,3000 do step(0,0); if i>120 and b(MAPID)==0x76 and u(GS+4)==3 and b(GS+0x14)==0 and u(STATE)>0 then ready=true;break end end
  assert(ready,'warp to MAP 76 failed'); for i=1,120 do step(0,0) end
  local ALL19=2^19-1;local DIVE=2^15
  local bits=u(LEARNED);memory.write_u32_be(LEARNED,math.floor(bits/(ALL19+1))*(ALL19+1)+(ALL19-DIVE),D)
  local BASE=memorysavestate.savecorestate()
  -- find the viewport yaw (core1): floats in 0x270000..0x290000 equal to the camera rotation yaw, checked on 3 frames
  local cands=nil
  for t=1,3 do step(0,0); local cy=f(0x37D96C); local nc={}
    if cands==nil then for a=0x270000,0x290000-4,4 do if f(a)==cy then nc[#nc+1]=a end end else for _,a in ipairs(cands) do if f(a)==cy then nc[#nc+1]=a end end end
    cands=nc end
  local cs={} for _,a in ipairs(cands) do cs[#cs+1]=string.format('%X',a) end
  note('viewport yaw candidates: '..table.concat(cs,' '))
  for ci,c in ipairs(CASES) do memorysavestate.loadcorestate(BASE)
    local log=assert(io.open(OUT..'dump-'..ci..'.txt','w'))
    local sw=false
    for i=1,240 do if i<=6 then place(c[1],-445,c[2]) end; step(0,0); local st=u(STATE)
      if i>6 and (st==0x2D or st==0x2E) and b(INWATER)==1 then sw=true; break end end
    note(string.format('case %d swim start %s at (%.4f,%.4f,%.4f) vy %.2f',ci,tostring(sw),f(POS),f(POS+4),f(POS+8),f(VEL+4)))
    local vi=0; local phase=0; local held=0
    local function dump(sx,sy) local p={tostring(vi),tostring(emu.framecount()),tostring(sx),tostring(sy)}
      for _,a in ipairs(FIELDS) do p[#p+1]=string.format('%08x',u(a)) end
      p[#p+1]=string.format('%x',u(STATE)); for _,a in ipairs(cands) do p[#p+1]=string.format('%08x',u(a)) end
      log:write(table.concat(p,' '),'\n') end
    dump(0,0)
    while vi<20000 do local sx,sy=0,0
      if phase==0 and f(VEL+4)>=c[3] then phase=1 end
      if phase==1 then sx,sy=c[4],c[5]; held=held+1 end
      step(sx,sy); vi=vi+1; dump(sx,sy)
      if held>900 then break end
      if b(INWATER)==0 and held>0 then for k=1,20 do step(sx,sy); vi=vi+1; dump(sx,sy) end; break end end
    log:close(); note(string.format('case %d done vi %d end (%.3f,%.3f,%.3f) vy %.2f inw %d',ci,vi,f(POS),f(POS+4),f(POS+8),f(VEL+4),b(INWATER))) end
  note('DONE')
end,debug.traceback)
if not ok then note('ERROR '..tostring(err)) end
client.exit()
