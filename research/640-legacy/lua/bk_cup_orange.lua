-- Claude 2026-11-22: the orange 640 setup (spot 143 + 2 punches, twirl L51 Up-Right, no camera, normal timer, release 3/25 R186-191,
-- push Down 2/5/3, pull Up k10) with every pause played as a player does it (console timing, no lag), for a PDF of every combo.
-- Route inputs up to the dive are the ones bk_cup_twdump.lua used for the search (cupconfirm.py 143 2 nl:L51UR, punch2.State, WAIT1 0).
-- 1) native releases R (stick let go on frame R) vs release pauses on frame F: keep the F whose next 30 updates are bit-identical to an R
-- 2) for each such F: push pause T frames after the release unpause press, T scanned around the search's W; door-top T grouped into
--    push updates by the launch state (same launch bits = same push update)
-- 3) every (release update, push update) combo played again; screenshot of the pause menu at each pause (the hold is extended to 70
--    frames in a side branch for the picture only; the game is frozen while paused, so this changes nothing) + readouts as the practice
--    ROM's pause coords show them; pull (live) and launch pictures too. Inputs of each combo to combos/<name>.csv.
-- Env: OUTD START TWF SX SY P RNAT WNAT PX PY QX QY K
local OUT=os.getenv('OUTD')..'/'
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local E=function(k) return tonumber(os.getenv(k)) end
local TWF,SX,SY,P,PX,PY,QX,QY,K=E('TWF'),E('SX'),E('SY'),E('P'),E('PX'),E('PY'),E('QX'),E('QY'),E('K')
local o=assert(io.open(OUT..'log.txt','w')); local function w(s) o:write(s..'\n'); o:flush() end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local REC=nil
local function st(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end
  joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance()
  if REC then REC[#REC+1]=string.format('%d,%d,%s',sx,sy,table.concat(keys or {},'+')) end end
local function upd(sx,sy) local g=u(0x37F2B8); local n=0; repeat st(sx,sy,{}); n=n+1 until u(0x37F2B8)~=g or n>8 end
local function bits() return string.format('%08X%08X%08X%08X',u(0x37CF70),u(0x37CF74),u(0x37CF78),u(0x37CE8C)) end
local function waitpause(sx,sy) local gp=u(0x275478); local same=0; for j=1,60 do st(sx,sy,{}); local g2=u(0x275478); if g2==gp then same=same+1 else same=0; gp=g2 end; if same>=10 then return true end end return false end
local function readout() return string.format('%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%X,%d',
  f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),f(0x37D064),f(0x280CE4),f(0x280CE0),f(0x280CD0),f(0x280CD4),f(0x280CD8),f(0x37CE88),f(0x37CE8C),f(0x37CE90),u(0x37DB34),u(0x275478)) end
local SH=assert(io.open(OUT..'shots.csv','w')); SH:write('combo,shot,file,note,x,y,z,facing,moving,cam_yaw,cam_pitch,cam_x,cam_y,cam_z,vx,vy,vz,state,gtimer\n')
local function shot(combo,name,note) local fn=combo..'_'..name..'.png'; client.screenshot(OUT..'shots/'..fn); SH:write(string.format('%s,%s,%s,%s,%s\n',combo,name,fn,note,readout())); SH:flush() end
-- picture of the pause menu: hold the same input until pause frame 70 in a side branch, screenshot, go back
local function menushot(combo,name,note,sx,sy,keys,held)
  local B=memorysavestate.savecorestate(); local r=REC; REC=nil
  for i=held+1,70 do st(sx,sy,keys) end; shot(combo,name,note..'; pause frame 70')
  memorysavestate.loadcorestate(B); pcall(memorysavestate.removestate,B); REC=r end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false)
  for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('START'))
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  REC={}
  for i=1,21 do st(0,0,{'Z'}) end; for i=1,5 do st(0,0,{'Z','C Left'}) end; for i=1,53 do st(0,0,{'Z'}) end
  w(string.format('after the Talon Trot entry: state %X (%.3f,%.3f,%.3f) yaw %.3f',u(0x37DB34),f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060)))
  -- twirl
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); for i=1,60 do st(0,0,{'Z'}) end
  for i=1,TWF-1 do st(-128,0,{'Z'}) end; st(-128,0,{'Z','Start'})
  for i=1,40 do st(0,0,{'Z'}); if i==10 or i==20 or i==30 then shot('test','twirl_p'..i,'twirl pause frame '..i) end end
  menushot('all','twirl','twirl: Left + Z, Start on frame '..TWF..'; in the pause stick neutral, Z held',0,0,{'Z'},40)
  for i=1,6 do st(0,0,{'Z','Start'}) end; for i=1,64 do st(0,0,{'Z'}) end
  w(string.format('after the twirl: facing %.3f cam %.3f',f(0x37D060),f(0x280CE4)))
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); for i=1,266 do st(0,0,{'Z'}) end
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); st(0,0,{'Z'}); for i=1,120 do st(0,-128,{'Z'}) end
  st(0,-128,{'Z','C Up'}); st(0,-128,{'Z','C Up'}); for i=3,P-1 do st(0,-128,{'Z'}) end
  for i=1,6 do st(0,-128,{'Z','Start'}) end
  for i=1,40 do st(SX,SY,{}); if i==10 or i==20 or i==30 then shot('test','dive_p'..i,'dive pause frame '..i) end end
  menushot('all','dive','dive: Down + Z, C-Up, Start on frame '..P..' after the C-Up press; in the pause let go of Z, hold Up-Right',SX,SY,{},46)
  for i=1,6 do st(SX,SY,{'Start'}) end
  w(string.format('after the dive pause: state %X (%.3f,%.3f,%.3f)',u(0x37DB34),f(0x37CF70),f(0x37CF74),f(0x37CF78)))
  local A=memorysavestate.savecorestate(); local REC0={} for i=1,#REC do REC0[i]=REC[i] end
  local function backA() memorysavestate.loadcorestate(A); REC={} for i=1,#REC0 do REC[i]=REC0[i] end end
  -- 1) release calibration
  local function rec30() local t={} for k=1,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bits() end return table.concat(t,'|') end
  local RN={} for x in os.getenv('RNAT'):gmatch('[^,]+') do RN[#RN+1]=tonumber(x) end
  local WN={} for x in os.getenv('WNAT'):gmatch('[^,]+') do WN[#WN+1]=tonumber(x) end
  local nat={} for i,R in ipairs(RN) do backA(); for k=1,R do st(SX,SY,{}) end; nat[i]=rec30() end
  local function relpause(F) for k=1,F-1 do st(SX,SY,{}) end; st(SX,SY,{'Start'}); st(SX,SY,{'Start'}); waitpause(SX,SY) end
  local MF={}   -- matched F: {F,i,seq}
  for F=RN[1]-8,RN[#RN]+4 do
    backA(); relpause(F); for j=1,70 do st(0,0,{}) end; for j=1,6 do st(0,0,{'Start'}) end
    local gp=u(0x275478); local fr=6; while u(0x275478)==gp and fr<300 do st(0,0,{}); fr=fr+1 end
    local t={bits()} for k=2,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bits() end; local seq=table.concat(t,'|')
    local hit=nil; for i in ipairs(RN) do if nat[i]==seq then hit=i end end
    w(string.format('release pause F%d: resumes %d frames after the unpause press; matches native %s',F,fr,hit and ('R'..RN[hit]) or 'none'))
    if hit then MF[#MF+1]={F=F,i=hit,seq=seq} end
  end
  -- 2) push scan
  local function pushpause(TT,combo)
    local tc=6; local gp=u(0x275478); while u(0x275478)==gp do st(0,0,{}); tc=tc+1 end
    return tc end
  local function live(combo)
    local slid=false; local kc=0; local pz=f(0x37CF78); local rise=0; local res='no launch'; local vyx=0; local sig=''; local shotp=false
    for i=1,3000 do
      local sx,sy=PX,PY; if slid and kc>=K then sx,sy=QX,QY end
      upd(sx,sy)
      if combo and slid and kc==K and not shotp then shotp=true; shot(combo,'pull',string.format('pull: Up on update %d after the slide (live, no pause)',K)) end
      local y,z,vy=f(0x37CF74),f(0x37CF78),f(0x37CE8C)
      if slid then kc=kc+1 elseif z-pz>1.0 and z>-1340 then rise=rise+1; if rise>=2 then slid=true; kc=1; if combo then shot(combo,'slide','slide seen (2nd update of the rise)') end end else rise=0 end
      pz=z
      if y>-98 then if vy>2000 then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; vyx=vy; sig=bits() end; break end
      if slid and vy<2 then break end
    end
    return res,vyx,sig end
  local function torelease_unpause(F,combo)
    relpause(F); for j=1,70 do st(0,0,{}) end
    if combo then shot(combo,'release',string.format('release: Up-Right, Start on frame %d; in the pause stick neutral; pause frame ~84',F)) end
    for j=1,6 do st(0,0,{'Start'}) end
    local tc=6; local gp=u(0x275478); while u(0x275478)==gp do st(0,0,{}); tc=tc+1 end
    return tc end
  local function push_at(tc,TT,combo)
    while tc<TT do st(0,0,{}); tc=tc+1 end
    local vyp=f(0x37CE8C)
    st(0,0,{'Start'}); st(0,0,{'Start'}); waitpause(0,0); for j=1,70 do st(PX,PY,{}) end
    if combo then shot(combo,'push',string.format('push: Start %d frames after the release unpause press (VY %.2f); in the pause hold Down',TT,vyp)) end
    for j=1,6 do st(PX,PY,{'Start'}) end
    local gp=u(0x275478); for j=1,200 do st(PX,PY,{}); if u(0x275478)~=gp then break end end
    return vyp end
  local SC=assert(io.open(OUT..'pushscan.csv','w')); SC:write('F,R,W,T,result,vy,vy_at_press,sig\n')
  local DT={}   -- DT[F] = list of {T,vy,sig}
  for _,m in ipairs(MF) do local W=WN[m.i]; DT[m.F]={}
    for dT=-20,12 do
      backA(); local tc=torelease_unpause(m.F,nil)
      local nu=1; while nu<20+W-1-12 do local g=u(0x37F2B8); repeat st(0,0,{}); tc=tc+1 until u(0x37F2B8)~=g; nu=nu+1 end
      local TT=tc+24+dT
      local vyp=push_at(tc,TT,nil); local res,vy,sig=live(nil)
      SC:write(string.format('%d,%d,%d,%d,%s,%.2f,%.2f,%s\n',m.F,RN[m.i],W,TT,res,vy,vyp,sig)); SC:flush()
      if res=='DOORTOP' then table.insert(DT[m.F],{T=TT,vy=vy,sig=sig}) end
    end
    local tt={} for _,d in ipairs(DT[m.F]) do tt[#tt+1]=d.T end
    w(string.format('SUMMARY release F%d (=R%d): door-top push T = %s',m.F,RN[m.i],table.concat(tt,' ')))
  end
  SC:close()
  -- 3) combos: release update = group of F with the same 30 updates after the resume; push update = group of T with the same launch bits
  local groups={}; local gi={}
  for _,m in ipairs(MF) do if #DT[m.F]>0 then if not gi[m.seq] then groups[#groups+1]={Fs={},seq=m.seq}; gi[m.seq]=#groups end; table.insert(groups[gi[m.seq]].Fs,m.F) end end
  local CB=assert(io.open(OUT..'combos.csv','w')); CB:write('combo,release_update,push_update,F,F_all,T,T_all,result,vy\n')
  local ci=0
  for g,G in ipairs(groups) do
    local F=G.Fs[1]; local pu={}; local pi={}
    for _,d in ipairs(DT[F]) do if not pi[d.sig] then pu[#pu+1]={Ts={},sig=d.sig,vy=d.vy}; pi[d.sig]=#pu end; table.insert(pu[pi[d.sig]].Ts,d.T) end
    for h,H in ipairs(pu) do
      ci=ci+1; local nm=string.format('c%02d',ci); local TT=H.Ts[1]
      backA(); local tc=torelease_unpause(F,nm); local vyp=push_at(tc,TT,nm); local res,vy=live(nm)
      for i=1,150 do st(QX,QY,{}); if i==40 then shot(nm,'launch',string.format('after the launch: %s, exit VY %.2f',res,vy)) end end
      local fo=assert(io.open(OUT..'combos/'..nm..'.csv','w')); fo:write('sx,sy,buttons\n'); for _,l in ipairs(REC) do fo:write(l..'\n') end; fo:close()
      local ts={} for _,x in ipairs(H.Ts) do ts[#ts+1]=x end
      CB:write(string.format('%s,%d,%d,%d,%s,%d,%s,%s,%.2f\n',nm,g,h,F,table.concat(G.Fs,' '),TT,table.concat(ts,' '),res,vy)); CB:flush()
      w(string.format('combo %s: release update %d (F %s), push update %d (T %s): %s VY %.2f',nm,g,table.concat(G.Fs,' '),h,table.concat(ts,' '),res,vy))
    end
  end
  CB:close()
end,debug.traceback)
w(ok and 'done' or ('ERROR '..tostring(err))); o:close(); SH:close(); client.exit()
