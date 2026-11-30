-- Paired PAL Door of Grunty Start-vs-neutral lag test at grounded front-side spots.
-- The spot is placed diagnostically; the pause and control branches use joypad only.
local OUT='E:/banjo/research/dog/pause-near-door-20261025/'
local FIX='E:/banjo/research/810/loop/CLIP134113122-before-final-cancel.State'
local D='RDRAM'
local POS={0x37CF70,0x37CF80,0x37CBE8,0x37CBF8,0x37C9F0}
local function f(a) return memory.readfloat(a,true,D) end
local function wf(a,v) memory.writefloat(a,v,true,D) end
local function u(a) return memory.read_u32_be(a,D) end
local function b(a) return memory.read_u8(a,D) end
local function step(keys)
  joypad.set(keys or {},1)
  joypad.setanalog({['X Axis']=0,['Y Axis']=0},1)
  emu.frameadvance()
end
local function run(n,keys) for i=1,n do step(keys) end end
assert((gameinfo.getromhash() or ''):upper():gsub('^SHA1:','')=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','PAL ROM required')
client.speedmode(4000);client.SetSoundOn(false);pcall(client.invisibleemulation,true)
local rows=assert(io.open(OUT..'paired-updates.csv','w'))
rows:write('spot,wait,case,update,dt,rawvi,mode\n')
local sum=assert(io.open(OUT..'paired-summary.csv','w'))
sum:write('spot,wait,case,valid,grounded,mode_before,mode_after,long_updates,first_long,max_dt\n')
local spot,wait,kind='?',0,'?'
local armed=false;local n=0;local long=0;local first=-1;local mx=0
local hook=event.onmemoryexecute(function()
  if not armed or u(0x37F2B4)~=3 then return end
  n=n+1
  local dt=f(0x384E60)
  if dt>.05 then long=long+1;if first<0 then first=n end end
  if dt>mx then mx=dt end
  rows:write(string.format('%s,%d,%s,%d,%.3f,%d,%d\n',spot,wait,kind,n,dt,u(0x384E64),u(0x37F2B4)))
end,0x80293488,'dog_paired_update')
local function resetstats(k) kind=k;armed=true;n=0;long=0;first=-1;mx=0 end
local function record(valid,ground,mode_before)
  sum:write(string.format('%s,%d,%s,%d,%d,%d,%d,%d,%d,%.3f\n',spot,wait,kind,valid and 1 or 0,ground,mode_before,u(0x37F2B4),long,first,mx))
  sum:flush();rows:flush()
end
local ok,err=xpcall(function()
  local spots={{'front_floor_A',1882.05,302.0,1118.67},{'front_floor_B',1921.29,262.2,1106.22}}
  for _,s in ipairs(spots) do
    spot=s[1]
    savestate.load(FIX);client.unpause()
    assert(u(0x383FB4)==0x93,'map 0x93 fixture required')
    for _,a in ipairs(POS) do wf(a,s[2]);wf(a+4,s[3]);wf(a+8,s[4]) end
    wf(0x37CE88,0);wf(0x37CE8C,0);wf(0x37CE90,0)
    run(40)
    for _,w in ipairs({0,10,20,30,40}) do
      -- Identical base state for both branches at each wait length.
      local base=memorysavestate.savecorestate()
      memorysavestate.loadcorestate(base);run(w)
      local branch=memorysavestate.savecorestate()
      wait=w
      memorysavestate.loadcorestate(branch)
      local ground=b(0x37CC49);local mode=u(0x37F2B4)
      resetstats('neutral');run(80);armed=false;record(mode==3,ground,mode)
      memorysavestate.loadcorestate(branch)
      ground=b(0x37CC49);mode=u(0x37F2B4)
      step({Start=true});run(30)
      local paused=u(0x37F2B4)==4
      resetstats('start');step({Start=true});run(80);armed=false
      record(paused and u(0x37F2B4)==3,ground,mode)
      memorysavestate.removestate(branch)
      memorysavestate.loadcorestate(base);run(10)
      memorysavestate.removestate(base)
    end
  end
  sum:write('LuaBatchCompleted true\n')
end,debug.traceback)
pcall(event.unregisterbyid,hook)
if not ok then sum:write('ERROR '..tostring(err)..'\n') end
sum:close();rows:close();client.exit()
