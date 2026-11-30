-- Claude 2026-11-13: every combination of the working pause frames of a C-Up route (dive x release x push; pull fixed at K).
-- Each stop's Start press is shifted d frames (copies of the frame before the press inserted, or frames before it removed), all shifts at once.
-- From 'push held' on, the push/pull is played live (hold push until the slide, pull K updates after it). Every frame actually played is
-- recorded and written to OUTD/combos/<name>.csv (sx,sy,buttons) for a BK2, plus 150 frames after the launch. Console timing (DT2).
-- Env: OUTD (route dir with /), START, COMBOS 'name:dive:release:push;...', K, PX,PY,QX,QY
local OUT=os.getenv('OUTD'); local D='RDRAM'
local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end
  savestate.load(os.getenv('START'))
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  local IN={} for l in io.lines(OUT..'inputs.csv') do if not l:match('^sx') then local sx,sy,b=l:match('^(-?%d+),(-?%d+),(.*)$'); IN[#IN+1]={tonumber(sx),tonumber(sy),b} end end
  local PH={} for l in io.lines(OUT..'phases.csv') do PH[#PH+1]=l end
  local function first(p) for i=1,#PH do if PH[i]:sub(1,#p)==p then return i end end end
  local aD,aR,aP,ph=first('DIVE PAUSE'),first('RELEASE: press Start'),first('PUSH at'),first('push held')
  local REC
  local function play(t) local p={} for k in t[3]:gmatch('[^+]+') do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=t[1],['Y Axis']=t[2]},1); REC[#REC+1]=string.format('%d,%d,%s',t[1],t[2],t[3]); emu.frameadvance() end
  local K=tonumber(os.getenv('K')); local PX,PY,QX,QY=tonumber(os.getenv('PX')),tonumber(os.getenv('PY')),tonumber(os.getenv('QX')),tonumber(os.getenv('QY'))
  local base=memorysavestate.savecorestate()
  local SUM=assert(io.open(OUT..'combos/combos.csv','w')); SUM:write('name,dive_d,release_d,push_d,result,vy,frames\n')
  for x in os.getenv('COMBOS'):gmatch('[^;]+') do
    local nm,dd,dr,dp=x:match('([^:]+):(-?%d+):(-?%d+):(-?%d+)'); local SH={[aD]=tonumber(dd),[aR]=tonumber(dr),[aP]=tonumber(dp)}
    local seq={}; local live
    for i=1,#IN do
      local d=SH[i]; if d then if d>0 then for k=1,d do seq[#seq+1]=IN[i-1] end elseif d<0 then for k=1,-d do table.remove(seq) end end end
      if i==ph then live=#seq+1; break end
      seq[#seq+1]=IN[i] end
    memorysavestate.loadcorestate(base); REC={}
    for k=1,live-1 do play(seq[k]) end
    -- v2 (2026-11-13): the slide is judged on whole game updates, and only after z rises on 2 updates in a row. A single update can read
    -- back a one-off spike (e.g. y -252, z +8, gone on the next update); v1 judged per frame and took that spike as the slide, pulling ~19 updates early.
    local slid=false; local kc=0; local res='no launch'; local best=0; local pz=f(0x37CF78); local rise=0
    for i=1,2000 do
      local sx,sy=PX,PY; if slid and kc>=K then sx,sy=QX,QY end
      local g=u(0x37F2B8); local n=0; repeat play({sx,sy,''}); n=n+1 until u(0x37F2B8)~=g or n>8
      local y,z,vy=f(0x37CF74),f(0x37CF78),f(0x37CE8C)
      if slid then kc=kc+1 elseif z-pz>1.0 and z>-1340 then rise=rise+1; if rise>=2 then slid=true; kc=1 end else rise=0 end
      pz=z
      if y>-98 then if vy>2000 then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; best=vy end; break end
      if slid and vy<2 then break end end
    if res~='no launch' then for i=1,150 do play({0,0,''}) end end
    local fo=assert(io.open(OUT..'combos/'..nm..'.csv','w')); fo:write('sx,sy,buttons\n'); for _,l in ipairs(REC) do fo:write(l..'\n') end; fo:close()
    SUM:write(string.format('%s,%s,%s,%s,%s,%.2f,%d\n',nm,dd,dr,dp,res,best,#REC)); SUM:flush()
  end
  SUM:close()
end,debug.traceback)
local h=io.open(OUT..'combos/done.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
