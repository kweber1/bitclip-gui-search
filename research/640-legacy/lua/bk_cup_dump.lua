-- Claude 2026-11-10: release-stop dump for the user's C-Up dive (C-up_strat.bk2). Play the movie to frame 3742 (first person, Down+Z held), stop it,
-- console timing patch (no lag), then C-Up+Z+Down 2 frames, Z+Down to frame CUP_D, then Up-Right (Z let go) for R frames (R=1 is the switch frame),
-- release, 20 settle updates, dump the full swim state (GPU SW_FULL format). Output CUP_OUT: states-<name>.txt, meta-<name>.csv.
local OUT=os.getenv('CUP_OUT'); local NAME=os.getenv('CUP_NAME'); local DD=tonumber(os.getenv('CUP_D') or '5')
local DX=tonumber(os.getenv('CUP_DX') or '127'); local DY=tonumber(os.getenv('CUP_DY') or '127')
local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local function full() return {x=f(0x37CF70),y=f(0x37CF74),z=f(0x37CF78),vx=f(0x37CE88),vy=f(0x37CE8C),vz=f(0x37CE90),yawI=f(0x37D064),cam=f(0x280CE4),
  pyaw=f(0x37D060),B0=f(0x37E388),B2=f(0x37E390),camt=f(0x37E5B8),camu4=f(0x37E5B4),camr=f(0x37E39C),st=u(0x37DB34),gt=u(0x275478)} end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
local function upd(sx,sy) local g=u(0x37F2B8); local n=0; repeat step(sx,sy,{}); n=n+1 until u(0x37F2B8)~=g or n>8 end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  while emu.framecount()<3742 do emu.frameadvance() end
  movie.stop()
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code at 0x8033E154'); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  if os.getenv('CUP_FLIPGT')=='1' then memory.write_u32_be(0x275478,u(0x275478)+1,D) end
  step(0,-128,{'Z','C Up'}); step(0,-128,{'Z','C Up'}); for i=3,DD do step(0,-128,{'Z'}) end
  local st=assert(io.open(OUT..'states-'..NAME..'.txt','w')); local sm=assert(io.open(OUT..'meta-'..NAME..'.csv.tmp','w')); sm:write('idx,R,x,y,z,vy,st,gt,rel_x,rel_y,rel_z,miny\n')
  local seen=false; local out=0; local fr=0; local miny=1e9
  for R=1,600 do
    while fr<R do step(DX,DY,{}); fr=fr+1; local y=f(0x37CF74); if y<miny then miny=y end end
    local RB=memorysavestate.savecorestate(); local rel=full()
    if R>=30 then
      for i=1,20 do upd(0,0) end; local q=full()
      st:write(string.format('%.9g %.9g %.9g %.9g %.9g %.9g %.9g %.9g 0 %.9g %.9g %.9g %.9g %.9g %.9g %d %d\n',q.x,q.y,q.z,q.vx,q.vy,q.vz,q.yawI,q.cam,q.pyaw,q.B0,q.B2,q.camt,q.camu4,q.camr,(q.st==0x2E) and 1 or 0,q.gt%2))
      sm:write(string.format('%d,%d,%.4f,%.4f,%.4f,%.2f,%X,%d,%.4f,%.4f,%.4f,%.2f\n',R-30,R,q.x,q.y,q.z,q.vy,q.st,q.gt,rel.x,rel.y,rel.z,miny)); sm:flush()
      local inside=(q.st==0x2D and q.y<-300 and q.z<-1300 and math.abs(q.x)<1000)
      if inside then seen=true; out=0 elseif seen then out=out+1 end
      memorysavestate.loadcorestate(RB)
      if seen and out>=10 then pcall(memorysavestate.removestate,RB); break end
      if (not seen) and R>=300 then pcall(memorysavestate.removestate,RB); break end
    end
    pcall(memorysavestate.removestate,RB)
  end
  st:close(); sm:close(); os.rename(OUT..'meta-'..NAME..'.csv.tmp',OUT..'meta-'..NAME..'.csv')
end,debug.traceback)
local h=io.open(OUT..'dump-done-'..NAME..'.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close()
client.exit()
