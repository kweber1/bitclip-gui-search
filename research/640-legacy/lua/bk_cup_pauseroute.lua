-- Claude 2026-11-10: the user's C-Up dive route at spot 143 WITH every pause, as a player does it (console timing, no lag), from C-up_strat.bk2
-- frame 3056 (Talon Trot on the lip). Twirl pause, C-Up out, camera taps, C-Up in, Down+Z, C-Up, DIVE pause on frame P after the C-Up press
-- (switch to the swim stick, Z off), RELEASE pause on frame F of the swim stick (neutral in the pause), PUSH pause T frames after the release
-- unpause press (push stick in the pause), pull live K updates after the slide. Scans F in RLO..RHI and T in TLO..THI, keeps the door-top
-- pairs, then replays the centre of the widest T window for inputs.csv / phases.csv (BK2 + video). Also saves start.State.
-- Env: OUTD PRE TWF CAM SX SY P RLO RHI TLO THI PX PY QX QY K
local OUT=os.getenv('OUTD')..'/'; local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua')
local D='RDRAM'; local function u(a)return memory.read_u32_be(a,D)end; local function f(a) return memory.readfloat(a,true,D) end
local E=function(k) return tonumber(os.getenv(k)) end
local SX,SY,P,PX,PY,QX,QY,K=E('SX'),E('SY'),E('P'),E('PX'),E('PY'),E('QX'),E('QY'),E('K')
local o=assert(io.open(OUT..'pauseroute.txt','w')); local function w(s) o:write(s..'\n'); o:flush() end
local IN={}; local NF=0; local PH='start'; local PHS={}
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function st(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance()
  NF=NF+1; IN[NF]=string.format('%d,%d,%s',sx,sy,table.concat(keys or {},'+')); PHS[NF]=type(PH)=='function' and PH() or PH; return L.snap() end
local function waitpause(sx,sy) local gp=u(0x275478); local same=0; for j=1,60 do st(sx,sy,{}); local g2=u(0x275478); if g2==gp then same=same+1 else same=0; gp=g2 end; if same>=10 then return true end end return false end
local function pauseswitch(ox,oy,nx,ny,what) PH=what..': press Start'; st(ox,oy,{'Start'}); st(ox,oy,{'Start'}); PH=what..': pausing'; local okp=waitpause(ox,oy); PH=what..': paused, hold the new stick'; for j=1,70 do st(nx,ny,{}) end; PH=what..': unpause (Start)'; for j=1,6 do st(nx,ny,{'Start'}) end; PH=what..': resuming'
  local gp=u(0x275478); for j=1,200 do local s=st(nx,ny,{}); if u(0x275478)~=gp then return s,okp end end return L.snap(),false end
local function launched(s) return s.y>-98 and s.vy>2000 end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  while emu.framecount()<3056 do emu.frameadvance() end; movie.stop(); savestate.save(OUT..'start.State')
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  PH='2 idle frames, Z held (flipped timer)'; for i=1,(E('PRE') or 0) do st(0,0,{'Z'}) end
  local F=E('TWF'); local tw=0
  PH='Talon Trot on the lip: Z + C-Up into first person'; st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); PH='first person: wait'; for i=1,60 do st(0,0,{'Z'}) end
  PH=function() return string.format('twirl: hold Left, frame %d of %d',tw,F) end; for i=1,F-1 do tw=tw+1; st(-128,0,{'Z'}) end; PH='twirl: Start on frame '..F; st(-128,0,{'Z','Start'})
  PH='twirl pause: stick neutral'; for i=1,40 do st(0,0,{'Z'}) end; PH='unpause (Start)'; for i=1,6 do st(0,0,{'Z','Start'}) end; PH='wait'; for i=1,64 do st(0,0,{'Z'}) end
  PH='C-Up out of first person (Talon Trot)'; st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); PH='Talon Trot: wait'; for i=1,266 do st(0,0,{'Z'}) end
  local CAM=os.getenv('CAM') or ''
  if CAM~='' then for kk,nn in CAM:gmatch('([^:;]+):(%d+)') do for k=1,tonumber(nn) do PH=(kk=='C Down') and 'camera: C-Down (zoom)' or ('camera: '..kk); for i=1,3 do st(0,0,{'Z',kk}) end; PH='wait'; for i=1,20 do st(0,0,{'Z'}) end end; PH='wait'; for i=1,60 do st(0,0,{'Z'}) end end
    PH='wait for the camera to settle (Z held)'; for i=1,340 do st(0,0,{'Z'}) end end
  PH='C-Up back into first person'; st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); PH='first person'; st(0,0,{'Z'}); PH='first person: hold Down + Z'; for i=1,120 do st(0,-128,{'Z'}) end
  PH='C-UP DIVE: press C-Up (Down + Z held)'; st(0,-128,{'Z','C Up'}); st(0,-128,{'Z','C Up'}); local df=2; PH=function() return string.format('trot walk off: Down + Z, frame %d after the C-Up press (pause on %d)',df,P) end; for i=3,P-1 do df=i; st(0,-128,{'Z'}) end
  PH='DIVE PAUSE: press Start on frame '..P..' after the C-Up press'; for i=1,6 do st(0,-128,{'Z','Start'}) end
  PH='dive pause: let go of Z, hold the swim stick'; for i=1,40 do st(SX,SY,{}) end; PH='dive: unpause (Start), keep the swim stick'; for i=1,6 do st(SX,SY,{'Start'}) end
  local s0=L.snap(); w(string.format('after the dive pause: state %X (%.3f,%.3f,%.3f)',s0.st,s0.x,s0.y,s0.z))
  local A=memorysavestate.savecorestate(); local NA=NF; local res={}
  -- Claude 2026-11-10 v2 (user: calibrate instead of scanning): 1) native stick release at R (as in the search), record the 30 updates after
  -- the stick goes neutral; 2) pause release on frames F near R, record the 30 updates after the game resumes; the F whose updates are
  -- bit-identical to R's = the pause frame for R. 3) push: the search's W counts updates after the 20-update settle, so the push update is
  -- release update + 20 + W; the push pause time T is predicted from the update counter and tested at T-6..T+6 only.
  local function bitsnap() return string.format('%08X%08X%08X%08X',u(0x37CF70),u(0x37CF74),u(0x37CF78),u(0x37CE8C)) end
  local function rec30() local t={} for k=1,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bitsnap() end return table.concat(t,'|') end
  local RN={} for x in os.getenv('RNAT'):gmatch('[^,]+') do RN[#RN+1]=tonumber(x) end
  local WN={} for x in os.getenv('WNAT'):gmatch('[^,]+') do WN[#WN+1]=tonumber(x) end
  local nat={}
  for i,R in ipairs(RN) do memorysavestate.loadcorestate(A); NF=NA; for k=1,R do st(SX,SY,{}) end; nat[i]=rec30() end
  local match={}
  for F=RN[1]-8,RN[#RN]+4 do
    memorysavestate.loadcorestate(A); NF=NA; for k=1,F-1 do st(SX,SY,{}) end
    st(SX,SY,{'Start'}); st(SX,SY,{'Start'}); waitpause(SX,SY); for j=1,70 do st(0,0,{}) end; for j=1,6 do st(0,0,{'Start'}) end
    local gp=u(0x275478); local fr=6; while u(0x275478)==gp and fr<300 do st(0,0,{}); fr=fr+1 end
    -- the first resumed update has just run; record it and the next 29 the same way as the native ones (state after each update)
    local t={bitsnap()} for k=2,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bitsnap() end; local seq=table.concat(t,'|')
    local hit=nil; for i,R in ipairs(RN) do if nat[i]==seq then hit=i end end
    -- also allow the native sequence shifted by one update
    if not hit then for i,R in ipairs(RN) do local a=nat[i]:sub(34) if seq:sub(1,#a)==a then hit=-i end end end
    w(string.format('pause release F%d: resumes %d frames after the unpause press; matches native %s',F,fr,hit and ((hit>0) and ('R'..RN[hit]) or ('R'..RN[-hit]..' shifted 1 update')) or 'none'))
    if hit and hit>0 and not (match[#match] and match[#match].i==hit) then match[#match+1]={F=F,i=hit,res=fr} end
  end
  if #match==0 then w('RESULT: no pause frame matches a native release'); return end
  -- push: for each matched (F,R,W), time the push pause by updates: count updates from the resume, press Start so the push lands on update 20+W
  for _,mm in ipairs(match) do local W=WN[mm.i]; local good={}
    for dT=-20,12 do
      memorysavestate.loadcorestate(A); NF=NA; for k=1,mm.F-1 do st(SX,SY,{}) end
      st(SX,SY,{'Start'}); st(SX,SY,{'Start'}); waitpause(SX,SY); for j=1,70 do st(0,0,{}) end; for j=1,6 do st(0,0,{'Start'}) end
      local tc=6; local gp=u(0x275478); while u(0x275478)==gp do st(0,0,{}); tc=tc+1 end
      -- v3: stop counting 12 updates early so dT<0 really pushes earlier (v2 clamped every dT<0 to dT=0)
      local nu=1; while nu<20+W-1-12 do local g=u(0x37F2B8); repeat st(0,0,{}); tc=tc+1 until u(0x37F2B8)~=g; nu=nu+1 end
      local TT=tc+24+dT; while tc<TT do st(0,0,{}); tc=tc+1 end
      local s=pauseswitch(0,0,PX,PY,'PUSH')
      local slid=false; local kc=0; local launch=false
      for i=1,3000 do local z0=s.z
        if not slid then s=st(PX,PY,{}); if s.z-z0>1.0 and s.z>-1340 then slid=true end
        else local g=u(0x37F2B8); local sx2,sy2=PX,PY; if kc>=K then sx2,sy2=QX,QY end; repeat s=st(sx2,sy2,{}) until u(0x37F2B8)~=g; kc=kc+1 end
        if s.y>-98 then launch=launched(s); break end; if s.vy<2 and slid then break end end
      w(string.format('F%d (=R%d, W%d) push pause T%d: %s VY %.2f',mm.F,RN[mm.i],W,TT,launch and 'LAUNCH' or 'no launch',s.vy))
      if launch and s.vy>=4273 then good[#good+1]=TT end
    end
    res[mm.F]=good; w(string.format('SUMMARY release F%d: door-top push T = %s',mm.F,table.concat(good,' ')))
  end
  -- widest consecutive T window over all F
  local bF,bLo,bHi,bN=nil,0,0,0
  for RF,g in pairs(res) do local s=1 for i=2,#g+1 do if i>#g or g[i]~=g[i-1]+1 then local n=i-s; if n>bN then bN=n; bF=RF; bLo=g[s]; bHi=g[i-1] end; s=i end end end
  if not bF then w('RESULT: no door top found'); return end
  local TT=math.floor((bLo+bHi)/2); w(string.format('BEST: release F%d, push T %d-%d (%d frames), replaying T%d',bF,bLo,bHi,bN,TT))
  memorysavestate.loadcorestate(A); NF=NA; local rf=0
  PH=function() return string.format('swim stick held: frame %d (release pause on %d)',rf,bF) end; for i=1,bF-1 do rf=rf+1; st(SX,SY,{}) end
  PH='RELEASE: press Start on frame '..bF; st(SX,SY,{'Start'}); st(SX,SY,{'Start'}); PH='release: pausing'; waitpause(SX,SY); PH='release pause: stick neutral'; for j=1,70 do st(0,0,{}) end
  PH='release: unpause (Start) = START THE TIMER'; for j=1,6 do st(0,0,{'Start'}) end
  local tc=6; PH=function() return string.format('charging, stick neutral: timer %.2f s (%d frames); push pause at %.2f s (works %.2f-%.2f)',tc/50,tc,TT/50,bLo/50,bHi/50) end
  local s; while tc<TT do s=st(0,0,{}); tc=tc+1 end
  s=pauseswitch(0,0,PX,PY,string.format('PUSH at %.2f s',TT/50)); PH='push held: Banjo slides up the ramp'
  local slid=false; local kc=0; local launch=false
  for i=1,3000 do local z0=s.z
    if not slid then s=st(PX,PY,{}); if s.z-z0>1.0 and s.z>-1340 then slid=true; PH=string.format('sliding: keep the push, pull %d updates after the slide',K) end
    else local g=u(0x37F2B8); local sx2,sy2=PX,PY; if kc>=K then sx2,sy2=QX,QY; PH='PULL (live): switch to the pull stick' end; repeat s=st(sx2,sy2,{}) until u(0x37F2B8)~=g; kc=kc+1 end
    if s.y>-98 then launch=launched(s); break end end
  PH='LAUNCH: out of the water'..((s.vy>=4273) and ', door top' or ''); for i=1,150 do st(QX,QY,{}) end
  w(string.format('RESULT: release pause F%d, push pause T%d (%.2f s after the release unpause press; works %d-%d), pull %d live: %s VY %.2f; %d frames',bF,TT,TT/50,bLo,bHi,K,launch and 'LAUNCH' or 'no launch',s.vy,NF))
  local fo=assert(io.open(OUT..'inputs.csv','w')); fo:write('sx,sy,buttons\n'); for i=1,NF do fo:write(IN[i]..'\n') end; fo:close()
  local g=assert(io.open(OUT..'phases.csv','w')); for i=1,NF do g:write(PHS[i]..'\n') end; g:close()
end,debug.traceback)
w(ok and 'done' or ('ERROR '..tostring(err))); o:close(); client.exit()
