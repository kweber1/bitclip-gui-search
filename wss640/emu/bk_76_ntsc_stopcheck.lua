-- Claude 2026-11-30: NTSC (US 1.0) emulator check of the GPU search from its own stop state (user's idea: teleport Banjo to the spot with that camera).
-- DIAGNOSTIC: warp to MAP 76, moves = all but Dive, swim started under the flat roof, then the stop row (SW_FULL: x y z vx vy vz yawI cam 0 pyaw B0 B2 camt camu4 camr st par)
-- is WRITTEN: position, velocity, yaw, camera yaw, look-ahead, rail position / speed / rate. Then real inputs: W neutral updates, creep until the slide, k updates, pull.
local OUT=os.getenv('NC_OUT'); local D='RDRAM'
local function f(a)return memory.readfloat(a,true,D)end
local function u(a)return memory.read_u32_be(a,D)end
local function b(a)return memory.read_u8(a,D)end
local function wf(a,v)memory.writefloat(a,v,true,D)end
local POS,VEL,STATE,INWATER,YAW=0x37C5A0,0x37C4B8,0x37D164,0x37BF61,0x37C690
local GS,MAPID,LEARNED=0x37E8E0,0x37E8F5,0x37C3A0
local POS_COPIES={0x37C5A0,0x37C5B0,0x37C218,0x37C228,0x37C020}
local out=assert(io.open(OUT,'w')); local function W(s) out:write(s..'\n'); out:flush() end
local UPD=0; event.onmemoryexecute(function() UPD=UPD+1 end,0x8033DD04,'nc_upd')
local VID=os.getenv('NC_VID'); local REC=false; local FN=0; local TRC=nil; local LAB=''
local function step(sx,sy) joypad.set({A=false,B=false,Z=false,Start=false,L=false,R=false,['C Up']=false,['C Down']=false,['C Left']=false,['C Right']=false},1); joypad.setanalog({['X Axis']=sx or 0,['Y Axis']=sy or 0},1); emu.frameadvance()
  if REC then FN=FN+1; client.screenshot(string.format('%sf_%06d.png',VID,FN)); TRC:write(string.format('%d,%s,%.3f,%.3f,%.3f,%.1f,%X,%d,%d\n',FN,LAB,f(POS),f(POS+4),f(POS+8),f(VEL+4),u(STATE),sx or 0,sy or 0)) end end
local function upd(sx,sy) local u0=UPD; local n=0; repeat step(sx,sy); n=n+1 until UPD>u0 or n>8; return n end
local function place(x,y,z) for _,p in ipairs(POS_COPIES) do wf(p,x);wf(p+4,y);wf(p+8,z) end end
local function put(s) place(s[1],s[2],s[3]); wf(VEL,s[4]);wf(VEL+4,s[5]);wf(VEL+8,s[6]); wf(YAW+4,s[7]); wf(YAW,s[10]); wf(0x37D96C,s[8]); wf(0x37D9B8,s[11]); wf(0x37D9C0,s[12]); wf(0x37DBE8,s[13]); wf(0x37DBE4,s[14]); wf(0x37D9CC,s[15]) end
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(client.speedmode,6400); if not VID then pcall(client.invisibleemulation,true) else TRC=assert(io.open(VID..'trace.csv','w')) end
  if movie.isloaded() then movie.stop() end
  savestate.load(os.getenv('NC_STATE') or 'E:/banjo/research/ntsc/us10-start.State'); step(0,0)
  memory.write_u8(GS+0x15,0x76,D);memory.write_u8(GS+0x16,1,D);memory.write_u8(GS+0x17,1,D);memory.write_u8(GS+0x18,0,D);memory.write_u8(GS+0x19,0,D);memory.write_u8(GS+0x14,1,D)
  local ready=false
  for i=1,3000 do step(0,0); if i>120 and b(MAPID)==0x76 and u(GS+4)==3 and b(GS+0x14)==0 and u(STATE)>0 then ready=true;break end end
  assert(ready,'warp to MAP 76 failed'); for i=1,120 do step(0,0) end
  local ALL19=2^19-1;local DIVE=2^15; local bits=u(LEARNED);memory.write_u32_be(LEARNED,math.floor(bits/(ALL19+1))*(ALL19+1)+(ALL19-DIVE),D)
  local sw=false
  for i=1,240 do if i<=6 then place(0,-445,-1345); wf(VEL,0);wf(VEL+4,0);wf(VEL+8,0) end; step(0,0); local st=u(STATE); if i>6 and (st==0x2D or st==0x2E) and b(INWATER)==1 then sw=true; break end end
  for i=1,200 do step(0,0) end
  W(string.format('swim %s state %X pos %.3f %.3f %.3f vy %.1f cam yaw %.3f rail t %.5f speed %.3f rate %.3f look %.3f %.3f',tostring(sw),u(STATE),f(POS),f(POS+4),f(POS+8),f(VEL+4),f(0x37D96C),f(0x37DBE8),f(0x37DBE4),f(0x37D9CC),f(0x37D9B8),f(0x37D9C0)))
  local BASE=memorysavestate.savecorestate(); local PH0,PH1=nil,nil
  local WL={} for v in (os.getenv('NC_W') or '605'):gmatch('%d+') do WL[#WL+1]=tonumber(v) end
  local K=tonumber(os.getenv('NC_K') or '1'); local PX,PY=tonumber(os.getenv('NC_PX') or '80'),tonumber(os.getenv('NC_PY') or '80'); local CX,CY=tonumber(os.getenv('NC_CX') or '0'),tonumber(os.getenv('NC_CY') or '-80')
  for l in io.lines(os.getenv('NC_STOPS')) do local s={} for v in l:gmatch('%S+') do s[#s+1]=tonumber(v) end; local R=table.remove(s,1)
    if #s>=24 then WL={s[18]}; K=s[19]; CX,CY,PX,PY=s[20],s[21],s[22],s[23] end   -- per-line setup: W k creep pull phase (2026-11-30)
    PH0,PH1=PH0 or 0,PH1 or 1; if os.getenv('NC_PHASE') then PH0=tonumber(os.getenv('NC_PHASE')); PH1=PH0 end
    for ph=PH0,PH1 do memorysavestate.loadcorestate(BASE); for i=1,ph do upd(0,0) end
      put(s); upd(0,0); put(s)       -- written on two updates so the game's own copies settle on it
      local S1=memorysavestate.savecorestate()
      local chk=string.format('after write: %.4f %.4f %.4f vy %.2f yaw %.3f cam %.3f t %.5f st %X',f(POS),f(POS+4),f(POS+8),f(VEL+4),f(YAW),f(0x37D96C),f(0x37DBE8),u(STATE))
      for _,Wn in ipairs(WL) do memorysavestate.loadcorestate(S1)
        for i=1,Wn do if VID and i==Wn-45 then REC=true; LAB='wait' end; upd(0,0) end; LAB='creep'; local pushvy=f(VEL+4); local px,pz0=f(POS),f(POS+8)
        local slid=nil; local pz=f(POS+8)
        for i=1,1500 do upd(CX,CY); local z=f(POS+8); if z-pz>1.0 and z>-1340 then slid=i; break end; pz=z; if b(INWATER)==0 then break end end
        local svy=f(VEL+4); local maxy=-9999; local launch=0; local lvy=0
        if slid then for i=1,K do upd(CX,CY) end; LAB='pull'
          local FOL=tonumber(os.getenv('NC_FOLLOW') or '40'); local out0=nil; local peakat=''
          local AIR=os.getenv('NC_AIR') or 'hold'; local path={}; local miny=9999
          for i=1,2000 do if out0 and AIR=='neutral' then upd(0,0) elseif out0 and AIR=='back' then upd(-PX,-PY) else upd(PX,PY) end; local y=f(POS+4); if out0 and y<miny then miny=y end; if out0 and (i-out0)%15==0 then path[#path+1]=string.format('%.0f/%.0f/%.0f',f(POS),y,f(POS+8)) end; if y>maxy then maxy=y; peakat=string.format('%.1f %.1f %.1f',f(POS),y,f(POS+8)) end; if y>-98 and f(VEL+4)>2000 then launch=1; if f(VEL+4)>lvy then lvy=f(VEL+4) end end
            if b(INWATER)==0 and not out0 then out0=i end; if out0 and i-out0>FOL then break end; if out0 and i-out0>20 and (f(VEL+4)>-2 and f(VEL+4)<2) and y<maxy-5 then break end; if not out0 and i>360 then break end end
          W('   peak at '..peakat..' | lowest after '..string.format('%.0f',miny)..' | air '..AIR..' | path '..table.concat(path,' ')) end; REC=false
        W(string.format('run,R %d,phase %d,W %d,%s,push at %.2f %.2f vy %.1f,creep updates %s,slide vy %.1f,launch %d,launch vy %.0f,max y %.1f,end %.1f %.1f %.1f st %X',R,ph,Wn,chk,px,pz0,pushvy,tostring(slid),svy,launch,lvy,maxy,f(POS),f(POS+4),f(POS+8),u(STATE))) end
      memorysavestate.removestate(S1) end end
  W('DONE')
end,debug.traceback)
if not ok then W('ERROR '..tostring(err)) end
out:close(); client.exit()
