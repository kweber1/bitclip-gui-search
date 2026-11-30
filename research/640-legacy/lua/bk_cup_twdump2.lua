-- Claude 2026-11-23: bk_cup_twdump.lua with the dive pause frame forced (env CUP_PFORCE, e.g. one frame late) instead of the first frame
-- that passes the 150-frame dive check (that check holds no R, so it misses R-held routes). Everything else unchanged.
-- Claude 2026-11-10: twirl search for the user's C-Up dive (C-up_strat.bk2 spot, left carving lip). No-lag patch.
-- Start: the movie at frame 3056 (Talon Trot, Z held). Per variant 'L F' / 'R F' / 'N 0' / 'U 0' (U = the user's own inputs 3057-3352):
--   twirl (L/R/N): Z+C-Up 2 frames (first person), Z 60, stick L/R + Z F frames with Start on frame F, pause: neutral+Z 40, Start 6, Z 64;
--   then the user's: Z+C-Up 2 (out), Z 266, Z+C-Up 2 (in), Z 1, Down+Z 120, Z+C-Up+Down 2 (out), Down+Z, Start+Down+Z 6 frames pressed on
--   frame CUP_P (4) after the C-Up press, in the pause Up-Right (no Z) 40, Start 6 with Up-Right, then Up-Right R frames from the first frame
--   after the unpause press, release, 20 settle updates, dump (GPU SW_FULL). Also checks that the pause on frame 5 gives the same state.
local OUT=os.getenv('CUP_OUT'); local LIST=os.getenv('CUP_LIST'); local P=tonumber(os.getenv('CUP_P') or '4')
local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local function full() return {x=f(0x37CF70),y=f(0x37CF74),z=f(0x37CF78),vx=f(0x37CE88),vy=f(0x37CE8C),vz=f(0x37CE90),yawI=f(0x37D064),cam=f(0x280CE4),
  pyaw=f(0x37D060),B0=f(0x37E388),B2=f(0x37E390),camt=f(0x37E5B8),camu4=f(0x37E5B4),camr=f(0x37E39C),st=u(0x37DB34),gt=u(0x275478)} end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
local function upd(sx,sy) local g=u(0x37F2B8); local n=0; repeat step(sx,sy,{}); n=n+1 until u(0x37F2B8)~=g or n>8 end
local function key(q) return string.format('%08X%08X%08X%08X%08X%08X%08X',memory.read_u32_be(0x37CF70,D),memory.read_u32_be(0x37CF74,D),memory.read_u32_be(0x37CF78,D),memory.read_u32_be(0x37CE8C,D),memory.read_u32_be(0x37D064,D),memory.read_u32_be(0x280CE4,D),u(0x37DB34)) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  local UI={}
  if os.getenv('CUP_START') and os.getenv('CUP_START')~='' then
    -- Claude 2026-11-10: start from a savestate (e.g. spot 134's preledge.State: Talon Trot on the lip, Z held), no extra frame after the load
    for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('CUP_START'))
  else
  while emu.framecount()<3352 do emu.frameadvance(); local fc=emu.framecount(); if fc>=3057 then UI[#UI+1]=movie.getinput(fc-1) end
    if fc==3056 then movie.stop(); break end end
  end
  -- movie stopped at 3056; read the user's inputs 3057..3352 from the movie file copy
  local rows={} for l in io.lines('E:/banjo/research/cupstrat/x-inputlog.txt') do rows[#rows+1]=l end
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  if os.getenv('CUP_START') and os.getenv('CUP_START')~='' then
    -- Claude 2026-11-10: our routes' Talon Trot entry from preledge.State (as in the 134/143 pause routes): Z 21, Z+C-Left 5, Z 53
    for i=1,21 do step(0,0,{'Z'}) end; for i=1,5 do step(0,0,{'Z','C Left'}) end; for i=1,53 do step(0,0,{'Z'}) end
    if os.getenv('CUP_WAIT1')=='1' then step(0,0,{'Z'}) end   -- Claude 2026-11-19: start one frame later (states whose update phase is odd, e.g. the ledge-move states)
    local s0=u(0x37DB34); local h=io.open(OUT..'start-state.txt','w'); h:write(string.format('state %X x %.3f y %.3f z %.3f yaw %.3f\n',s0,f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060))); h:close()
  end
  local B0=memorysavestate.savecorestate()
  local summ=assert(io.open(OUT..'summary-'..LIST:gsub('[^%w]','')..'.csv','a'))
  for l in io.lines(OUT..LIST) do
    local d,F,SK=l:match('(%a) (%d+) ?(%a*)'); if d then F=tonumber(F); if SK=='' then SK='UR' end; local name=d..F..SK
    local SX=(SK=='UL') and -80 or ((SK=='UR') and 80 or 0); local SY=(SK=='U') and 127 or 80
    if not io.open(OUT..'meta-'..name..'.csv','r') then
      memorysavestate.loadcorestate(B0)
      if d=='U' then
        for i=1,#rows do local t={} for w in rows[i]:gmatch('[^,]+') do t[#t+1]=w end
          local ks={} for k=4,#t do ks[#ks+1]=t[k] end step(tonumber(t[2]),tonumber(t[3]),ks) end
      else
        step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); for i=1,60 do step(0,0,{'Z'}) end
        if d~='N' then local sx=(d=='L') and -128 or 127
          for i=1,F-1 do step(sx,0,{'Z'}) end; step(sx,0,{'Z','Start'})
          for i=1,40 do step(0,0,{'Z'}) end; for i=1,6 do step(0,0,{'Z','Start'}) end end
        for i=1,64 do step(0,0,{'Z'}) end
      end
      local tw=full()
      step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); for i=1,266 do step(0,0,{'Z'}) end
      local CAM=os.getenv('CUP_CAM') or ''
      if CAM~='' then for kk,nn in CAM:gmatch('([^:;]+):(%d+)') do for k=1,tonumber(nn) do for i=1,3 do step(0,0,{'Z',kk}) end; for i=1,20 do step(0,0,{'Z'}) end end; for i=1,60 do step(0,0,{'Z'}) end end
        for i=1,340 do step(0,0,{'Z'}) end end
      step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); step(0,0,{'Z'}); for i=1,120 do step(0,-128,{'Z'}) end
      local pre=full(); local A=memorysavestate.savecorestate()
      local function dive(p) memorysavestate.loadcorestate(A)
        step(0,-128,{'Z','C Up'}); step(0,-128,{'Z','C Up'}); for i=3,p-1 do step(0,-128,{'Z'}) end
        for i=1,6 do step(0,-128,{'Z','Start'}) end; for i=1,40 do step(SX,SY,{}) end; for i=1,6 do step(SX,SY,{'Start'}) end end
      -- Claude 2026-11-10: the update phase changes with the setup, so find the first pause frame (3..10 after the C-Up press) that dives and
      -- goes under the roof (y < -300, z < -1300 after 150 frames of Up-Right), and check the next frame gives the identical state.
      local PB=nil; local keys={}
      for p=3,11 do dive(p); local mn=1e9; for i=1,150 do step(SX,SY,{}); local y=f(0x37CF74); if y<mn then mn=y end end
        keys[p]=key(); if PB==nil and mn<-500 and f(0x37CF74)<-300 and f(0x37CF78)<-1300 then PB=p end end
      local same=0; if PB and keys[PB+1]==keys[PB] then same=1 end
      if os.getenv('CUP_PFORCE') and os.getenv('CUP_PFORCE')~='' then PB=tonumber(os.getenv('CUP_PFORCE')) end
      P=PB or 4; dive(P)
      local NODIVE=(PB==nil)
      local st=assert(io.open(OUT..'states-'..name..'.txt','w')); local sm=assert(io.open(OUT..'meta-'..name..'.csv.tmp','w')); sm:write('idx,R,x,y,z,vy,st,gt,rel_x,rel_y,rel_z,miny\n')
      local seen=false; local out=0; local fr=0; local miny=1e9; local n2D=0
      for R=1,(NODIVE and 0 or 700) do
        step(SX,SY,(os.getenv('CUP_RD')=='1') and {'R'} or {}); fr=fr+1; local y=f(0x37CF74); if y<miny then miny=y end
        if R>=30 then
          local RB=memorysavestate.savecorestate(); local rel=full()
          for i=1,20 do upd(0,0) end; local q=full()
          st:write(string.format('%.9g %.9g %.9g %.9g %.9g %.9g %.9g %.9g 0 %.9g %.9g %.9g %.9g %.9g %.9g %d %d\n',q.x,q.y,q.z,q.vx,q.vy,q.vz,q.yawI,q.cam,q.pyaw,q.B0,q.B2,q.camt,q.camu4,q.camr,(q.st==0x2E) and 1 or 0,q.gt%2))
          sm:write(string.format('%d,%d,%.4f,%.4f,%.4f,%.2f,%X,%d,%.4f,%.4f,%.4f,%.2f\n',R-30,R,q.x,q.y,q.z,q.vy,q.st,q.gt,rel.x,rel.y,rel.z,miny))
          local inside=(q.st==0x2D and q.y<-300 and q.z<-1300 and math.abs(q.x)<1000)
          if inside then seen=true; out=0; n2D=n2D+1 elseif seen then out=out+1 end
          memorysavestate.loadcorestate(RB); pcall(memorysavestate.removestate,RB)
          if seen and out>=10 then break end
          if (not seen) and R>=320 then break end
        end
      end
      st:close(); sm:close(); os.rename(OUT..'meta-'..name..'.csv.tmp',OUT..'meta-'..name..'.csv')
      summ:write(string.format(SK..',%s,%d,%.3f,%.3f,%X,%.3f,%.3f,%.3f,%.2f,%s,%d,%d\n',d,F,tw.pyaw,tw.cam,pre.st,pre.x,pre.y,pre.z,miny,tostring(PB),same,n2D)); summ:flush()
      pcall(memorysavestate.removestate,A)
    end end
  end
  summ:close()
end,debug.traceback)
local h=io.open(OUT..'done-'..LIST:gsub('[^%w]','')..'.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close()
client.exit()
