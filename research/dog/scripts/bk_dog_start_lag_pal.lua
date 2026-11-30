-- PAL Door of Grunty plain-Start lag screen. No hourglass or forced timestep.
-- Position is set diagnostically once per spot; every pause is ordinary Start input.
local OUT='E:/banjo/research/dog/pause-near-door-20261025/'
local FIX='E:/banjo/research/810/loop/CLIP134113122-before-final-cancel.State'
local D='RDRAM'
local POS={0x37CF70,0x37CF80,0x37CBE8,0x37CBF8,0x37C9F0}
local function f(a) return memory.readfloat(a,true,D) end
local function wf(a,v) memory.writefloat(a,v,true,D) end
local function u(a) return memory.read_u32_be(a,D) end
local function b(a) return memory.read_u8(a,D) end
local function step(keys,ix,iy)
  joypad.set(keys or {},1)
  joypad.setanalog({['X Axis']=ix or 0,['Y Axis']=iy or 0},1)
  emu.frameadvance()
end
local function run(n,keys,ix,iy) for i=1,n do step(keys,ix,iy) end end
assert((gameinfo.getromhash() or ''):upper():gsub('^SHA1:','')=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','PAL ROM required')
client.speedmode(4000);client.SetSoundOn(false);pcall(client.invisibleemulation,true)
local updates=assert(io.open(OUT..'updates.csv','w'))
updates:write('spot,cycle,resume_update,dt,rawvi,mode,x,y,z\n')
local summary=assert(io.open(OUT..'summary.csv','w'))
summary:write('spot,cycle,settled_y,settled_ground,mode_before,mode_paused,mode_after,long_updates,max_dt,first_long_update,x_after,y_after,z_after\n')
local spot='';local cycle=0;local armed=false;local nupdate=0;local long=0;local first=-1;local maxdt=0
local hook=event.onmemoryexecute(function()
  if not armed then return end
  nupdate=nupdate+1
  local dt=f(0x384E60)
  if dt>maxdt then maxdt=dt end
  if dt>.05 then long=long+1;if first<0 then first=nupdate end end
  updates:write(string.format('%s,%d,%d,%.3f,%d,%d,%.3f,%.3f,%.3f\n',spot,cycle,nupdate,dt,u(0x384E64),u(0x37F2B4),f(0x37CF70),f(0x37CF74),f(0x37CF78)))
end,0x80293488,'dog_start_update')
local ok,err=xpcall(function()
  local spots={{'front_floor_A',1882.05,302.0,1118.67},{'front_floor_B',1921.29,262.2,1106.22}}
  for _,s in ipairs(spots) do
    spot=s[1]
    savestate.load(FIX);client.unpause()
    assert(u(0x383FB4)==0x93,'map 0x93 fixture required')
    for _,a in ipairs(POS) do wf(a,s[2]);wf(a+4,s[3]);wf(a+8,s[4]) end
    wf(0x37CE88,0);wf(0x37CE8C,0);wf(0x37CE90,0)
    run(40)
    local sy,sg=f(0x37CF74),b(0x37CC49)
    for k=1,5 do
      cycle=k
      local before=u(0x37F2B4)
      run(2,{Start=true});run(30)
      local paused=u(0x37F2B4)
      armed=true;nupdate=0;long=0;first=-1;maxdt=0
      run(2,{Start=true});run(60)
      armed=false
      summary:write(string.format('%s,%d,%.3f,%d,%d,%d,%d,%d,%.3f,%d,%.3f,%.3f,%.3f\n',spot,k,sy,sg,before,paused,u(0x37F2B4),long,maxdt,first,f(0x37CF70),f(0x37CF74),f(0x37CF78)))
      summary:flush();updates:flush()
    end
  end
  summary:write('LuaBatchCompleted true\n')
end,debug.traceback)
pcall(event.unregisterbyid,hook)
if not ok then summary:write('ERROR '..tostring(err)..'\n') end
summary:close();updates:close();client.exit()
