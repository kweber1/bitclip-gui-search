-- Claude 2026-11-22: bk_cup_combopdf.lua split into parts so several emulators can share one setup (MODE scan / combos).
-- MODE=scan: FG W DLO DHI -> pushscan-F<FG>.csv.  MODE=combos: FS (F list, first = main) SCANF (push scan csv) RU TAG ALLSHOTS -> combos-<TAG>.csv,
-- shots-<TAG>.csv, shots\<TAG>p<n>_*.png, combos\<TAG>p<n>.csv.  The rest as bk_cup_combopdf.lua:
-- one C-Up dive setup from a start state, played with every pause (console timing,
-- no lag), every (release update, push update) combo, pause-menu pictures + readouts for a PDF, inputs of each combo for a BK2.
-- Inputs up to the dive are bk_cup_twdump.lua's (the search's): trot entry Z 21, Z+C-Left 5, Z 53 (+1 Z frame if WAIT1=1), twirl, camera taps
-- (CAM), dive pause on frame P; the swim stick (SX,SY) is held with R when RD=1 (R not held in the pauses).
-- 1) release pause frames F matched to native releases R (30 updates bit-identical); 2) push pause T scanned for the first F of each
-- release update (dT DLO..DHI around the search's W); door-top T grouped into push updates by the launch bits; 3) every combo played again
-- with pictures; the other release frame and the other push frame of each combo are played too (check).
-- Env: OUTD START WAIT1 TWF TWD(L/R) CAM RD SX SY P RNAT WNAT PX PY QX QY K DLO DHI
local OUT=os.getenv('OUTD')..'/'; local MODE=os.getenv('MODE'); local TAG=os.getenv('TAG') or MODE
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local E=function(k) return tonumber(os.getenv(k)) end
local TWF,SX,SY,P,PX,PY,QX,QY,K=E('TWF'),E('SX'),E('SY'),E('P'),E('PX'),E('PY'),E('QX'),E('QY'),E('K')
local DLO,DHI=E('DLO') or -6,E('DHI') or 14
local TWX=(os.getenv('TWD')=='R') and 127 or -128
local SK=(os.getenv('RD')=='1') and {'R'} or {}
local function withk(t,k) local r={} for _,x in ipairs(t) do r[#r+1]=x end r[#r+1]=k; return r end
local o=assert(io.open(OUT..'log-'..TAG..'.txt','w')); local function w(s) o:write(s..'\n'); o:flush() end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local REC=nil
local function st(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end
  joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance()
  if REC then REC[#REC+1]=string.format('%d,%d,%s',sx,sy,table.concat(keys or {},'+')) end end
local function upd(sx,sy) local g=u(0x37F2B8); local n=0; repeat st(sx,sy,{}); n=n+1 until u(0x37F2B8)~=g or n>8 end
local function bits() return string.format('%08X%08X%08X%08X',u(0x37CF70),u(0x37CF74),u(0x37CF78),u(0x37CE8C)) end
local function waitpause(sx,sy,keys) local gp=u(0x275478); local same=0; for j=1,60 do st(sx,sy,keys or {}); local g2=u(0x275478); if g2==gp then same=same+1 else same=0; gp=g2 end; if same>=10 then return true end end return false end
local function readout() return string.format('%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%.6f,%X,%d',
  f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),f(0x37D064),f(0x280CE4),f(0x280CE0),f(0x280CD0),f(0x280CD4),f(0x280CD8),f(0x37CE88),f(0x37CE8C),f(0x37CE90),u(0x37DB34),u(0x275478)) end
local SH=assert(io.open(OUT..'shots-'..TAG..'.csv','w')); SH:write('combo,shot,file,note,x,y,z,facing,moving,cam_yaw,cam_pitch,cam_x,cam_y,cam_z,vx,vy,vz,state,gtimer\n')
local function shot(combo,name,note) local fn=combo..'_'..name..'.png'; client.screenshot(OUT..'shots/'..fn); SH:write(string.format('%s,%s,%s,%s,%s\n',combo,name,fn,note,readout())); SH:flush() end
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
  if os.getenv('WAIT1')=='1' then st(0,0,{'Z'}) end
  w(string.format('after the Talon Trot entry: state %X (%.3f,%.3f,%.3f) yaw %.3f',u(0x37DB34),f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060)))
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); for i=1,60 do st(0,0,{'Z'}) end
  for i=1,TWF-1 do st(TWX,0,{'Z'}) end; st(TWX,0,{'Z','Start'})
  for i=1,40 do st(0,0,{'Z'}) end
  if os.getenv('ALLSHOTS')=='1' then menushot('all','twirl','twirl',0,0,{'Z'},40) end
  for i=1,6 do st(0,0,{'Z','Start'}) end; for i=1,64 do st(0,0,{'Z'}) end
  w(string.format('after the twirl: state %X facing %.3f cam %.3f',u(0x37DB34),f(0x37D060),f(0x280CE4)))
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); for i=1,266 do st(0,0,{'Z'}) end
  w(string.format('after C-Up out: state %X',u(0x37DB34)))
  local CAM=os.getenv('CAM') or ''
  if CAM~='' then for kk,nn in CAM:gmatch('([^:;]+):(%d+)') do for k=1,tonumber(nn) do for i=1,3 do st(0,0,{'Z',kk}) end; for i=1,20 do st(0,0,{'Z'}) end end; for i=1,60 do st(0,0,{'Z'}) end end
    for i=1,340 do st(0,0,{'Z'}) end end
  st(0,0,{'Z','C Up'}); st(0,0,{'Z','C Up'}); st(0,0,{'Z'}); for i=1,120 do st(0,-128,{'Z'}) end
  w(string.format('before the dive: state %X',u(0x37DB34)))
  st(0,-128,{'Z','C Up'}); st(0,-128,{'Z','C Up'}); for i=3,P-1 do st(0,-128,{'Z'}) end
  for i=1,6 do st(0,-128,{'Z','Start'}) end
  for i=1,40 do st(SX,SY,{}) end
  if os.getenv('ALLSHOTS')=='1' then menushot('all','dive','dive',SX,SY,{},46) end
  for i=1,6 do st(SX,SY,{'Start'}) end
  w(string.format('after the dive pause: state %X (%.4f,%.4f,%.4f)',u(0x37DB34),f(0x37CF70),f(0x37CF74),f(0x37CF78)))
  local A=memorysavestate.savecorestate(); local REC0={} for i=1,#REC do REC0[i]=REC[i] end
  local function backA() memorysavestate.loadcorestate(A); REC={} for i=1,#REC0 do REC[i]=REC0[i] end end
  local function relpause(F) for k=1,F-1 do st(SX,SY,SK) end; st(SX,SY,withk(SK,'Start')); st(SX,SY,withk(SK,'Start')); waitpause(SX,SY,SK) end
  -- the slide: first update on which z rises (> 1.0, z > -1340); the pull is read K+1 updates later (k as in the search: K=10 = the 12th
  -- update counting the first rising one as 1). A one-update spike is rejected: if z does not rise again on the next update, that update
  -- is played again from the saved state with the push stick (bk_cup_combos.lua v2 needed 2 rising updates, which is one update late for K=0).
  local function live(combo)
    local slid=false; local kc=0; local pz=f(0x37CF78); local res='no launch'; local vyx=0; local sig=''; local shotp=false
    local B=nil; local Bn=0; local Bz=0
    for i=1,3000 do
      local pull=(slid and kc>=K)
      local sx,sy=PX,PY; if pull then sx,sy=QX,QY end
      upd(sx,sy)
      local y,z,vy=f(0x37CF74),f(0x37CF78),f(0x37CE8C)
      local rose=(z-pz>1.0 and z>-1340)
      local skip=false
      if B then
        if rose then pcall(memorysavestate.removestate,B); B=nil
        else memorysavestate.loadcorestate(B); pcall(memorysavestate.removestate,B); B=nil
          if REC then for j=#REC,Bn+1,-1 do REC[j]=nil end end
          slid=false; kc=0; pz=Bz; skip=true end
      end
      if not skip then
        if pull and combo and not shotp then shotp=true; shot(combo,'pull','pull') end
        if slid then kc=kc+1 elseif rose then slid=true; kc=0; B=memorysavestate.savecorestate(); Bn=REC and #REC or 0; Bz=z end
        pz=z
        if y>-98 then if vy>2000 then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; vyx=vy; sig=bits() end; break end
        if slid and vy<2 then break end
      end
    end
    if B then pcall(memorysavestate.removestate,B) end
    return res,vyx,sig end
  local function torelease_unpause(F,combo)
    relpause(F); for j=1,70 do st(0,0,{}) end
    if combo then shot(combo,'release','release') end
    for j=1,6 do st(0,0,{'Start'}) end
    local tc=6; local gp=u(0x275478); while u(0x275478)==gp do st(0,0,{}); tc=tc+1 end
    return tc end
  local function push_at(tc,TT,combo)
    while tc<TT do st(0,0,{}); tc=tc+1 end
    local vyp=f(0x37CE8C)
    st(0,0,{'Start'}); st(0,0,{'Start'}); waitpause(0,0); for j=1,70 do st(PX,PY,{}) end
    if combo then shot(combo,'push','push') end
    for j=1,6 do st(PX,PY,{'Start'}) end
    local gp=u(0x275478); for j=1,200 do st(PX,PY,{}); if u(0x275478)~=gp then break end end
    return vyp end
  if MODE=='cal' then
    -- Claude 2026-11-23: release pause frames F vs native releases R (30 updates bit-identical), as in bk_cup_combopdf.lua
    local function rec30() local t={} for k=1,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bits() end return table.concat(t,'|') end
    local RN={} for x in os.getenv('RNAT'):gmatch('[^,]+') do RN[#RN+1]=tonumber(x) end
    local nat={} for i,R in ipairs(RN) do backA(); for k=1,R do st(SX,SY,SK) end; nat[i]=rec30() end
    for F=RN[1]-8,RN[#RN]+4 do
      backA(); relpause(F); for j=1,70 do st(0,0,{}) end; for j=1,6 do st(0,0,{'Start'}) end
      local gp=u(0x275478); local fr=6; while u(0x275478)==gp and fr<300 do st(0,0,{}); fr=fr+1 end
      local t={bits()} for k=2,30 do local g=u(0x37F2B8); repeat st(0,0,{}) until u(0x37F2B8)~=g; t[k]=bits() end; local seq=table.concat(t,'|')
      local hit={} for i in ipairs(RN) do if nat[i]==seq then hit[#hit+1]='R'..RN[i] end end
      w(string.format('release pause F%d: resumes %d frames after the unpause press; matches native %s',F,fr,#hit>0 and table.concat(hit,'/') or 'none'))
    end
  elseif MODE=='scan' then
    local FG=E('FG'); local W=E('W')
    local SC=assert(io.open(OUT..'pushscan-F'..FG..'.csv','w')); SC:write('F,R,W,T,result,vy,vy_at_press,sig\n')
    local tt={}
    for dT=DLO,DHI do
      backA(); local tc=torelease_unpause(FG,nil)
      local nu=1; while nu<20+W-1-12 do local g2=u(0x37F2B8); repeat st(0,0,{}); tc=tc+1 until u(0x37F2B8)~=g2; nu=nu+1 end
      local TT=tc+24+dT
      local vyp=push_at(tc,TT,nil); local res,vy,sig=live(nil)
      SC:write(string.format('%d,0,%d,%d,%s,%.2f,%.2f,%s\n',FG,W,TT,res,vy,vyp,sig)); SC:flush()
      if res=='DOORTOP' then tt[#tt+1]=TT end
    end
    SC:close(); w(string.format('SUMMARY release F%d: door-top push T = %s',FG,table.concat(tt,' ')))
  else
    local FS={} for x in os.getenv('FS'):gmatch('[^,]+') do FS[#FS+1]=tonumber(x) end
    local F=FS[1]; local RU=E('RU'); local dt={}
    for l in io.lines(os.getenv('SCANF')) do local t={} for x in (l..','):gmatch('([^,]*),') do t[#t+1]=x end
      if tonumber(t[1])==F and t[5]=='DOORTOP' then dt[#dt+1]={T=tonumber(t[4]),vy=tonumber(t[6]),sig=t[8]} end end
    table.sort(dt,function(a,b) return a.T<b.T end)
    local pu={}; local pi={}
    for _,d in ipairs(dt) do if not pi[d.sig] then pu[#pu+1]={Ts={},sig=d.sig,vy=d.vy}; pi[d.sig]=#pu end; table.insert(pu[pi[d.sig]].Ts,d.T) end
    local CB=assert(io.open(OUT..'combos-'..TAG..'.csv','w')); CB:write('combo,release_update,push_update,F,F_all,T,T_all,result,vy,check\n')
    for h,H in ipairs(pu) do
      local nm=string.format('%sp%d',TAG,h); local TT=H.Ts[1]
      backA(); local tc=torelease_unpause(F,nm); local vyp=push_at(tc,TT,nm); local res,vy,sig=live(nm)
      for i=1,150 do st(QX,QY,{}); if i==40 then shot(nm,'launch','launch') end end
      local fo=assert(io.open(OUT..'combos/'..nm..'.csv','w')); fo:write('sx,sy,buttons\n'); for _,l in ipairs(REC) do fo:write(l..'\n') end; fo:close()
      local chk={}
      for _,F2 in ipairs(FS) do for _,T2 in ipairs(H.Ts) do if not (F2==F and T2==TT) and (F2==F or T2==TT) then
        backA(); local tc2=torelease_unpause(F2,nil); push_at(tc2,T2,nil); local r2,v2,s2=live(nil)
        chk[#chk+1]=string.format('F%d/T%d %s%s',F2,T2,r2,(s2==sig) and ' same' or ' DIFFERENT') end end end
      CB:write(string.format('%s,%d,%d,%d,%s,%d,%s,%s,%.2f,%s\n',nm,RU,h,F,table.concat(FS,' '),TT,table.concat(H.Ts,' '),res,vy,table.concat(chk,' | '))); CB:flush()
      w(string.format('combo %s: release update %d (F %s), push update %d (T %s): %s VY %.2f; check %s',nm,RU,table.concat(FS,' '),h,table.concat(H.Ts,' '),res,vy,table.concat(chk,' | ')))
    end
    CB:close()
  end
end,debug.traceback)
w(ok and 'done' or ('ERROR '..tostring(err))); o:close(); SH:close(); client.exit()
