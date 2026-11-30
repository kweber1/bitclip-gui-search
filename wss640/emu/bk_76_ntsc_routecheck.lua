-- Claude 2026-11-29: NTSC (US 1.0) emulator check of a setup found by the NTSC test port of the 640 water-switch-skip search.
-- DIAGNOSTIC start: warp to MAP 76 from us10-start.State, moves = all but Dive, Banjo PLACED at the simulator's start (the PAL lip spot),
-- Talon Trot entry, then the simulator's frame script (frames file), swim-down Up for R frames, 20 neutral updates (the stop), W neutral
-- updates, creep Down until the slide, k updates, pull stick. Real inputs after the placement. Output: one line per run.
local OUT=os.getenv('NC_OUT'); local FR=os.getenv('NC_FRAMES'); local D='RDRAM'
local function f(a)return memory.readfloat(a,true,D)end
local function u(a)return memory.read_u32_be(a,D)end
local function b(a)return memory.read_u8(a,D)end
local function wf(a,v)memory.writefloat(a,v,true,D)end
local POS,VEL,STATE,INWATER,YAW=0x37C5A0,0x37C4B8,0x37D164,0x37BF61,0x37C690
local GS,MAPID,LEARNED=0x37E8E0,0x37E8F5,0x37C3A0
local POS_COPIES={0x37C5A0,0x37C5B0,0x37C218,0x37C228,0x37C020}
local out=assert(io.open(OUT,'w')); local function W(s) out:write(s..'\n'); out:flush() end
local BT={'A','B','Z','Start','L','R','C Up','C Down','C Left','C Right'}
local UPD=0
event.onmemoryexecute(function() UPD=UPD+1 end,0x8033DD04,'nc_upd')
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end
  joypad.set(p,1); joypad.setanalog({['X Axis']=sx or 0,['Y Axis']=sy or 0},1); emu.frameadvance() end
local function upd(sx,sy,keys) local u0=UPD; local n=0; repeat step(sx,sy,keys); n=n+1 until UPD>u0 or n>8; return n end
local function place(x,y,z,yaw) for _,p in ipairs(POS_COPIES) do wf(p,x);wf(p+4,y);wf(p+8,z) end;wf(VEL,0);wf(VEL+4,0);wf(VEL+8,0); if yaw then wf(YAW,yaw); wf(YAW+4,yaw) end end
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(client.speedmode,6400); pcall(client.invisibleemulation,true)
  if movie.isloaded() then movie.stop() end
  local frames={}; local st=nil
  for l in io.lines(FR) do local t={} for w in (l..','):gmatch('([^,]*),') do t[#t+1]=w end
    if t[1]=='start' then st={tonumber(t[2]),tonumber(t[3]),tonumber(t[4]),tonumber(t[5])} elseif t[1]~='f0' then local ks={} for k in (t[3] or ''):gmatch('[^|]+') do ks[#ks+1]=k end; frames[#frames+1]={tonumber(t[1]),tonumber(t[2]),ks} end end
  savestate.load(os.getenv('NC_STATE') or 'E:/banjo/research/ntsc/us10-start.State'); step(0,0)
  memory.write_u8(GS+0x15,0x76,D);memory.write_u8(GS+0x16,1,D);memory.write_u8(GS+0x17,1,D);memory.write_u8(GS+0x18,0,D);memory.write_u8(GS+0x19,0,D);memory.write_u8(GS+0x14,1,D)
  local ready=false
  for i=1,3000 do step(0,0); if i>120 and b(MAPID)==0x76 and u(GS+4)==3 and b(GS+0x14)==0 and u(STATE)>0 then ready=true;break end end
  assert(ready,'warp to MAP 76 failed'); for i=1,120 do step(0,0) end
  local ALL19=2^19-1;local DIVE=2^15; local bits=u(LEARNED);memory.write_u32_be(LEARNED,math.floor(bits/(ALL19+1))*(ALL19+1)+(ALL19-DIVE),D)
  for i=1,8 do place(st[1],st[2]+2,st[3],st[4]); step(0,0) end; for i=1,60 do step(0,0) end
  W(string.format('placed: state %X pos %.3f %.3f %.3f yaw %.3f inwater %d',u(STATE),f(POS),f(POS+4),f(POS+8),f(YAW),b(INWATER)))
  for i=1,21 do step(0,0,{'Z'}) end; for i=1,5 do step(0,0,{'Z','C Left'}) end; for i=1,53 do step(0,0,{'Z'}) end
  for i=1,3 do place(st[1],f(POS+4),st[3],st[4]); step(0,0,{'Z'}) end; for i=1,300 do step(0,0,{'Z'}) end
  W(string.format('trot: state %X pos %.6f %.6f %.6f yaw %.6f (wanted %.6f %.6f %.6f yaw %.6f)',u(STATE),f(POS),f(POS+4),f(POS+8),f(YAW),st[1],st[2],st[3],st[4]))
  local BASE=memorysavestate.savecorestate()
  local RL={} for v in (os.getenv('NC_R') or '146'):gmatch('%d+') do RL[#RL+1]=tonumber(v) end
  local WL={} for v in (os.getenv('NC_W') or '605'):gmatch('%d+') do WL[#WL+1]=tonumber(v) end
  local K=tonumber(os.getenv('NC_K') or '1'); local PX,PY=tonumber(os.getenv('NC_PX') or '80'),tonumber(os.getenv('NC_PY') or '80'); local CX,CY=tonumber(os.getenv('NC_CX') or '0'),tonumber(os.getenv('NC_CY') or '-80')
  for ph=0,1 do for _,R in ipairs(RL) do
    memorysavestate.loadcorestate(BASE); if ph==1 then step(0,0,{'Z'}) end
    local u0=UPD; for i=1,#frames do step(frames[i][1],frames[i][2],frames[i][3]) end
    local pre=string.format('pre %.3f %.3f %.3f st %X upd %d of %d frames',f(POS),f(POS+4),f(POS+8),u(STATE),UPD-u0,#frames)
    for i=1,R do step(0,127,{}) end; for i=1,20 do upd(0,0,{}) end
    local stop=string.format('stop %.4f %.4f %.4f vy %.2f st %X yaw %.3f',f(POS),f(POS+4),f(POS+8),f(VEL+4),u(STATE),f(YAW))
    local S1=memorysavestate.savecorestate()
    for _,Wn in ipairs(WL) do memorysavestate.loadcorestate(S1)
      for i=1,Wn do upd(0,0,{}) end; local pushvy=f(VEL+4)
      local slid=nil; local pz=f(POS+8)
      for i=1,1500 do upd(CX,CY,{}); local z=f(POS+8); if z-pz>1.0 and z>-1340 then slid=i; break end; pz=z; if b(INWATER)==0 then break end end
      local svy=f(VEL+4); local maxy=-9999; local launch=0
      if slid then for i=1,K do upd(CX,CY,{}) end
        for i=1,360 do upd(PX,PY,{}); local y=f(POS+4); if y>maxy then maxy=y end; if y>-98 and f(VEL+4)>2000 then launch=1 end; if b(INWATER)==0 and i>40 then break end end end
      W(string.format('run,phase %d,R %d,W %d,%s,%s,push vy %.1f,creep updates %s,slide vy %.1f,launch %d,max y %.1f,end %.1f %.1f %.1f st %X',ph,R,Wn,pre,stop,pushvy,tostring(slid),svy,launch,maxy,f(POS),f(POS+4),f(POS+8),u(STATE))) end
    memorysavestate.removestate(S1) end end
  W('DONE')
end,debug.traceback)
if not ok then W('ERROR '..tostring(err)) end
out:close(); client.exit()
