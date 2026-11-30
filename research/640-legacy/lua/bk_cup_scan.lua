-- Claude 2026-11-13: re-test of the pause windows of a C-Up route with the fixed slide detection (whole updates, 2 rising updates in a row).
-- Each job 'twirl:dive:release:push:K' shifts those Start presses by d frames at once (copies of the frame before the press inserted, or frames
-- before it removed) and plays the push/pull live from 'push held' (pull K updates after the slide). Prefixes are cached per (twirl,dive,release).
-- Env: OUTD, START, JOBS 'tw:dd:dr:dp:K;...', PMIN (lowest push d), PX,PY,QX,QY, CSV. Console timing (DT2).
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
  local aT,aD,aR,aP,ph=first('twirl: Start on frame'),first('DIVE PAUSE'),first('RELEASE: press Start'),first('PUSH at'),first('push held')
  local function play(t) local p={} for k in t[3]:gmatch('[^+]+') do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=t[1],['Y Axis']=t[2]},1); emu.frameadvance() end
  local PX,PY,QX,QY=tonumber(os.getenv('PX')),tonumber(os.getenv('PY')),tonumber(os.getenv('QX')),tonumber(os.getenv('QY')); local PMIN=tonumber(os.getenv('PMIN'))
  local base=memorysavestate.savecorestate(); local cache={}
  local SUM=assert(io.open(OUT..os.getenv('CSV'),'w')); SUM:write('twirl_d,dive_d,release_d,push_d,K,result,vy\n')
  local function build(tw,dd,dr,dp)
    local SH={[aT]=tw,[aD]=dd,[aR]=dr,[aP]=dp}; local seq={}; local posP; local live
    for i=1,#IN do
      local d=SH[i]; if d and d~=0 then if d>0 then for k=1,d do seq[#seq+1]=IN[i-1] end else for k=1,-d do table.remove(seq) end end end
      if i==aP then posP=#seq+1 end
      if i==ph then live=#seq+1; break end
      seq[#seq+1]=IN[i] end
    return seq,posP,live end
  for x in os.getenv('JOBS'):gmatch('[^;]+') do
    local tw,dd,dr,dp,K=x:match('(-?%d+):(-?%d+):(-?%d+):(-?%d+):(-?%d+)'); tw,dd,dr,dp,K=tonumber(tw),tonumber(dd),tonumber(dr),tonumber(dp),tonumber(K)
    local seq,posP,live=build(tw,dd,dr,dp)
    local key=tw..':'..dd..':'..dr; local s0,_=build(tw,dd,dr,0); local _,pP0=build(tw,dd,dr,0); local cut=pP0-1+math.min(PMIN,0)
    if not cache[key] then memorysavestate.loadcorestate(base); for k=1,cut do play(s0[k]) end; cache[key]=memorysavestate.savecorestate() end
    memorysavestate.loadcorestate(cache[key])
    for k=cut+1,live-1 do play(seq[k]) end
    local slid=false; local kc=0; local res='no launch'; local best=0; local pz=f(0x37CF78); local rise=0
    for i=1,2000 do
      local sx,sy=PX,PY; if slid and kc>=K then sx,sy=QX,QY end
      local g=u(0x37F2B8); local n=0; repeat play({sx,sy,''}); n=n+1 until u(0x37F2B8)~=g or n>8
      local y,z,vy=f(0x37CF74),f(0x37CF78),f(0x37CE8C)
      if slid then kc=kc+1 elseif z-pz>1.0 and z>-1340 then rise=rise+1; if rise>=2 then slid=true; kc=1 end else rise=0 end
      pz=z
      if y>-98 then if vy>2000 then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; best=vy end; break end
      if slid and vy<2 then break end end
    SUM:write(string.format('%d,%d,%d,%d,%d,%s,%.2f\n',tw,dd,dr,dp,K,res,best)); SUM:flush()
  end
  SUM:close()
end,debug.traceback)
local h=io.open(OUT..os.getenv('CSV')..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
