-- Claude 2026-10-20: NTSC (US 1.0) test of the 640-room water launch recipes.
-- Setup (DIAGNOSTIC, before any try): load research/ntsc/us10-start.State (lair, map 0x93), warp to MAP 76 exit 1 through
-- the game's own warp request (game_state +0x14..0x19, as banjo-debug-hud), set learned moves = all except Dive.
-- Each try: teleport Banjo under the flat roof (all 5 position copies, speed 0) at a random park spot
-- x U(-20,20), z U(-1365,-1345), feet -445; the game's own water entry (state 4C) then starts the swim (VY 133.33),
-- which is the stopwatch start. From that swim-start state, CONTROLLER ONLY, two arms:
--   BASE: neutral charge, push = DL (world heading 315) at a random push VY, until the slide;
--   WALL: steer toward the +x wall (heading 90) from the swim start until the push, then creep heading 30 (diagonal).
-- After the slide: pull-back held at full tilt, world heading 135 (UR) / 150 / 155 / 160, switched at slide + k updates
-- (k = 0..20; NTSC = 30 updates/s, 2 VI each). Fast exit (VY > 2000) -> flight (full stick to (1250,-60), flap at
-- VY <= -300) to log the landing. Stick directions use the camera measured at each swim start (stick Up for 4 VI).
-- Runs until OUT/STOP exists.
local W=tonumber(os.getenv('BK_WORKER') or '0') or 0
local NW=tonumber(os.getenv('BK_WORKERS') or '1') or 1
local KMAX=20
local SRC='E:/banjo/research/ntsc/us10-start.State'
local OUT='E:/banjo/research/rbb-lobby/claude-76-ntsc-20261020/'
local D='RDRAM'
local function f(a)return memory.readfloat(a,true,D)end
local function u(a)return memory.read_u32_be(a,D)end
local function b(a)return memory.read_u8(a,D)end
local function wf(a,v)memory.writefloat(a,v,true,D)end
-- US 1.0 addresses (banjo-debug-hud profile; decomp symbol addresses)
local POS,VEL,STATE,INWATER,D279=0x37C5A0,0x37C4B8,0x37D164,0x37BF61,0x37C279
local GS,MAPID,LEARNED=0x37E8E0,0x37E8F5,0x37C3A0
local POS_COPIES={0x37C5A0,0x37C5B0,0x37C218,0x37C228,0x37C020}
local proof=assert(io.open(OUT..'proof-'..W..'.txt','w'))
local function note(s)proof:write(s..'\n');proof:flush();console.writeline(s)end
local function status(s)local h=io.open(OUT..'status-'..W..'.txt','w') if h then h:write(s..'\n');h:close() end end
local function stopped()local h=io.open(OUT..'STOP','r') if h then h:close();return true end return false end
local CAM=0
local function snap() return {x=f(POS),y=f(POS+4),z=f(POS+8),vy=f(VEL+4),state=u(STATE),inw=b(INWATER)} end
local function isswim(st)return st==0x2D or st==0x2E or st==0x4C or st==0x77 or st==0x96 end
local function round(v)return v>=0 and math.floor(v+.5)or math.ceil(v-.5)end
local function step(sx,sy,keys)
  local p={A=false,B=false,Z=false,Start=false,L=false,R=false,['C Up']=false,['C Down']=false,['C Left']=false,['C Right']=false}
  for _,k in ipairs(keys or {}) do p[k]=true end
  joypad.set(p,1);joypad.setanalog({['X Axis']=sx or 0,['Y Axis']=sy or 0},1)
  emu.frameadvance()
  return snap()
end
local function region(q)
  if q.y>=2390 and q.x>=1190 and q.x<=1560 and q.z>=-130 and q.z<=130 then return 'PATH2400' end
  if q.y>=1885 and q.x>=990 and q.x<=1560 and q.z>=-330 and q.z<=330 then return 'LEDGE1900' end
  if q.inw==0 and q.y>=1585 and q.y<=1615 and q.x>=860 and q.x<=1220 and q.z>=-670 and q.z<=-290 then return 'STEP1600' end
  if q.inw==0 and q.y>=1385 and q.y<=1415 and q.x>=940 and q.x<=1220 and q.z>=-340 and q.z<=10 then return 'STEP1400' end
  if q.inw==1 then return 'water' end
  return string.format('y%.0f',q.y)
end
-- full-tilt stick for a world heading (BK yaw: 0 = +z, 90 = +x), relative to the measured camera CAM
local function aimfull(h)
  local d=math.rad(h-(CAM+180))
  local sx,cy=-math.sin(d),math.cos(d)
  local function ax(c,mx) if math.abs(c)<0.005 then return 0 end local r=7+math.abs(c)*(mx-7) return c>0 and round(r) or -round(r) end
  return ax(sx,59),ax(cy,61)
end
local function flight(thr,tx,tz)
  local q=snap();local peak=q.y;local want=false;local seen=false;local n=0
  for i=1,540 do
    local keys={}
    if not want and q.vy<=thr and i>2 then want=true end
    if want then if q.state==0x10 and not seen then seen=true end;n=n+1;if seen or n%6~=0 then keys={'A'} end end
    local sx,sy=0,0
    if math.sqrt((tx-q.x)^2+(tz-q.z)^2)>40 then sx,sy=aimfull(math.deg(math.atan(tx-q.x,tz-q.z))) end
    q=step(sx,sy,keys)
    if q.y>peak then peak=q.y end
    if q.inw==1 and i>10 then break end
    if b(D279)==1 and q.vy<=0 and i>5 and not isswim(q.state) and q.y>0 then break end
  end
  return q,peak
end
local function place(x,y,z) for _,p in ipairs(POS_COPIES) do wf(p,x);wf(p+4,y);wf(p+8,z) end;wf(VEL,0);wf(VEL+4,0);wf(VEL+8,0) end
local ARMS={{name='BASE',hold=nil,creep=315},{name='WALL',hold=90,creep=30}}
local H2={{'UR',135},{'H150',150},{'H155',155},{'H160',160}}
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(client.speedmode,6400)
  math.randomseed(20261030+7919*W)
  local okload=savestate.load(SRC)
  step(0,0)
  note(string.format('loaded %s (%s): mode %d map %X state %X frame %d rom %s',SRC,tostring(okload),u(GS+4),b(MAPID),u(STATE),emu.framecount(),gameinfo.getromhash() or '?'))
  assert(u(GS+4)==3,'unexpected start mode')
  memory.write_u8(GS+0x15,0x76,D);memory.write_u8(GS+0x16,1,D);memory.write_u8(GS+0x17,1,D)
  memory.write_u8(GS+0x18,0,D);memory.write_u8(GS+0x19,0,D);memory.write_u8(GS+0x14,1,D)
  local ready=false
  for i=1,3000 do step(0,0); if i>120 and b(MAPID)==0x76 and u(GS+4)==3 and b(GS+0x14)==0 and u(STATE)>0 then ready=true;break end end
  assert(ready,'warp to MAP 76 failed')
  for i=1,120 do step(0,0) end
  local ALL19=2^19-1;local DIVE=2^15
  local bits=u(LEARNED);memory.write_u32_be(LEARNED,math.floor(bits/(ALL19+1))*(ALL19+1)+(ALL19-DIVE),D)
  local s=snap()
  note(string.format('worker %d of %d: in MAP 76 at (%.1f,%.1f,%.1f) state %X inwater %d; moves set (no Dive)',W,NW,s.x,s.y,s.z,s.state,s.inw))
  local BASE=memorysavestate.savecorestate()
  local res=assert(io.open(OUT..'branches-'..W..'.csv','w'))
  res:write('worker,try,arm,x0,z0,cam,push_vy,push_x,push_z,slide_ok,slide_vy,k,h2,result,ev,vy,x,y,z,land,peak\n')
  local ntry,nb,nfast=0,0,0
  while not stopped() do
    ntry=ntry+1
    memorysavestate.loadcorestate(BASE)
    local x0,z0=-20+40*math.random(),-1395+25*math.random()
    -- teleport under the roof and let the game's own water entry start the swim
    local sw=nil
    for i=1,240 do
      if i<=6 then place(x0,-445,z0) end
      s=step(0,0)
      if i>6 and (s.state==0x2D or s.state==0x2E) and s.inw==1 then sw=s;break end
    end
    if not sw or s.y>-380 then
      note(string.format('try %d: no swim start under the roof (%.1f,%.1f,%.1f) state %X',ntry,s.x,s.y,s.z,s.state))
    else
      local SW=memorysavestate.savecorestate()
      -- camera calibration: stick Up for 4 VI from the swim start, heading of the motion = camera + 180
      local c0=snap();for i=1,4 do s=step(0,61) end
      local dx,dz=s.x-c0.x,s.z-c0.z
      if dx*dx+dz*dz>0.0001 then CAM=math.deg(math.atan(dx,dz))-180 end
      local push_target=4300+800*math.random()
      for _,arm in ipairs(ARMS) do
        memorysavestate.loadcorestate(SW);s=snap()
        local d=math.max(0,(-1306.4-s.z));local vt=math.max(2500,push_target-16*d)
        local guard,drift=0,false
        while s.vy<vt and guard<9000 do
          local sx,sy=0,0
          if arm.hold then sx,sy=aimfull(arm.hold) end
          s=step(sx,sy);guard=guard+1
          if not isswim(s.state) or s.inw==0 or s.z>-1290 or math.abs(s.x)>220 or s.y>-300 then drift=true;break end
        end
        if drift or s.vy<vt then
          res:write(string.format('%d,%d,%s,%.3f,%.3f,%.2f,%.2f,%.3f,%.3f,drift,%.3f,%X,%d,%d,,,,,,,\n',W,ntry,arm.name,x0,z0,CAM,s.vy,s.x,s.z,s.y,s.state,s.inw,guard));res:flush()
        else
          local px,pz,pvy=s.x,s.z,s.vy
          local hist={};local vi=0;hist[0]=s;local slide=false
          for i=1,6000 do s=step(aimfull(arm.creep));vi=vi+1;hist[vi]=s
            if hist[vi-2] and s.z>-1340 and s.z-hist[vi-2].z>1.0 then slide=true;break end
            if not isswim(s.state) or s.inw==0 then break end
          end
          if not slide then
            res:write(string.format('%d,%d,%s,%.3f,%.3f,%.2f,%.2f,%.3f,%.3f,0,%.2f,,,,,,,,,,\n',W,ntry,arm.name,x0,z0,CAM,pvy,px,pz,s.vy));res:flush()
          else
            local sl=s
            for k=0,KMAX do
              local SK=memorysavestate.savecorestate()
              for _,h2 in ipairs(H2) do
                memorysavestate.loadcorestate(SK);local q=snap();local prevq=q;local r='timeout';local ev=0
                for j=1,600 do q=step(aimfull(h2[2]))
                  if prevq.inw==1 and q.inw==0 then r='exit';ev=j;break end
                  if isswim(q.state) and q.vy>0 and q.vy<2 and prevq.vy>50 then r='clamp';ev=j;break end
                  prevq=q end
                nb=nb+1
                local land,pk='',0
                if r=='exit' and q.vy>2000 then
                  nfast=nfast+1;local ex=q
                  local L,peak=flight(-300,1250,-60);land=region(L);pk=peak;q=ex
                  note(string.format('  FAST try %d %s (x0 %.2f z0 %.2f push %.1f) slide VY %.1f k %d %s: exit VY %.2f at (%.2f,%.2f,%.2f) -> %s peak %.1f',
                    ntry,arm.name,x0,z0,pvy,sl.vy,k,h2[1],q.vy,q.x,q.y,q.z,land,pk))
                end
                res:write(string.format('%d,%d,%s,%.3f,%.3f,%.2f,%.2f,%.3f,%.3f,1,%.2f,%d,%s,%s,%d,%.2f,%.3f,%.3f,%.3f,%s,%.1f\n',
                  W,ntry,arm.name,x0,z0,CAM,pvy,px,pz,sl.vy,k,h2[1],r,ev,q.vy,q.x,q.y,q.z,land,pk))
              end
              memorysavestate.loadcorestate(SK);memorysavestate.removestate(SK);s=snap()
              if k<KMAX then local p1=s;s=step(aimfull(arm.creep));s=step(aimfull(arm.creep))
                if (p1.inw==1 and s.inw==0) or (isswim(s.state) and s.vy>0 and s.vy<2 and p1.vy>50) then break end end
            end
            res:flush()
          end
        end
      end
      memorysavestate.removestate(SW)
    end
    status(string.format('worker %d: %d tries, %d branches, %d fast exits',W,ntry,nb,nfast))
  end
  note(string.format('STOPPED worker %d: %d tries, %d branches, %d fast exits',W,ntry,nb,nfast))
  status(string.format('worker %d: Finished (stopped), %d tries, %d branches, %d fast exits',W,ntry,nb,nfast))
  res:close()
end,debug.traceback)
if not ok then note('ERROR '..tostring(err));status('worker '..W..': Error '..tostring(err)) end
proof:close()
client.exit()
