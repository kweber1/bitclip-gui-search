-- Door of Grunty model cache check. The near-door placement is diagnostic only.
-- It is not a controller-only route. Cache and collision probes are read-only.
local ROOT='E:/banjo/'
local OUT=ROOT..'research/dog/cache-check-20261025/result.txt'
local FIX=ROOT..'research/810/loop/CLIP134113122-before-final-cancel.State'
local D='RDRAM'
local function A(x) return x%0x800000 end
local function u(x) return memory.read_u32_be(A(x),D) end
local function s(x) return memory.read_s32_be(A(x),D) end
local function f(x) return memory.readfloat(A(x),true,D) end
local function wf(x,v) memory.writefloat(A(x),v,true,D) end
local file=assert(io.open(OUT,'w'))
local function say(...) file:write(string.format(...),'\n');file:flush() end
local aa,mc=0x36EAE0,0x36ED40
local pool=0x36ED48
local pos={0x37CF70,0x37CF80,0x37CBE8,0x37CBF8,0x37C9F0}
local door,entry
local phase=''
local events={}
local function heapGate()
  local h=u(pool)-0x10;local n=0
  while n<20000 do local p=u(h);if p==0 then break end;h=p;n=n+1 end
  local last=h+0x211120-0x20
  if u(last+4)~=last+0x20 or ((u(last+0xC)>>6)&3)~=2 then return -1 end
  local b=u(last+0x10);if b==0 then return -1 end
  return u(b+4)-b-0x10
end
local function findDoor()
  local base=u(aa);local count=s(base)
  assert(base>=0x80000000 and base<0x80800000 and count>0 and count<1000,'bad actor array')
  for i=0,count-1 do
    local a=base+8+i*0x180;local marker=u(a)
    if marker>=0x80000000 and marker<0x80800000 and ((u(marker+0x14)>>11)&0x3FF)==0x264 then
      door=a
      local idx=(u(a+0x44)>>14)&0x3FF
      entry=u(mc)+idx*0x14
      say('actor %08X marker %08X index %03X model %08X position %.1f %.1f %.1f',a,marker,idx,u(entry),f(a+4),f(a+8),f(a+12))
      return
    end
  end
  error('Door of Grunty actor not found')
end
local function hook(name,address)
  return event.onmemoryexecute(function()
    if entry and phase~='' and #events<5000 then
      events[#events+1]={phase,name,emu.framecount(),u(entry),f(pos[1]),f(pos[1]+4),f(pos[1]+8)}
    end
  end,address,'dog_cache_'..name)
end
local ids={hook('player',0x80297584),hook('floor',0x8029332C),hook('line',0x80245984),hook('sphere',0x80321084)}
local function step(n,keys)
  for i=1,n do
    joypad.set(keys or {},1)
    joypad.setanalog({['X Axis']=0,['Y Axis']=0},1)
    emu.frameadvance()
  end
end
local ok,err=xpcall(function()
  assert((gameinfo.getromhash() or ''):upper():gsub('^SHA1:','')=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','PAL ROM required')
  client.speedmode(4000);client.SetSoundOn(false);pcall(client.invisibleemulation,true)
  savestate.load(FIX);client.unpause();step(5)
  assert(u(0x383FB4)==0x93,'MAP 93 required')
  findDoor()
  phase='original';step(100);phase=''
  say('original end model %08X door actor %08X lastuse %d freeblock %d',u(entry),door,u(entry+0x10),heapGate())
  savestate.load(FIX);client.unpause();step(5);findDoor()
  -- Door-local z=-100, x=0; PAL world floor approximately Y=258.
  for _,p in ipairs(pos) do wf(p,2515);wf(p+4,258);wf(p+8,1311) end
  wf(0x37CE88,0);wf(0x37CE8C,0);wf(0x37CE90,0)
  phase='placed';step(150);phase=''
  say('placed end player %.2f %.2f %.2f model %08X lastuse %d freeblock %d',f(pos[1]),f(pos[1]+4),f(pos[1]+8),u(entry),u(entry+0x10),heapGate())
  local base=memorysavestate.savecorestate()
  for _,test in ipairs({
    {name='neutral'},
    {name='c_up',key='C Up',presses=1},
    {name='c_right4',key='C Right',presses=4},
    {name='c_left4',key='C Left',presses=4},
    {name='c_down2',key='C Down',presses=2},
    {name='pause',key='Start',presses=1,pause=true}
  }) do
    memorysavestate.loadcorestate(base)
    findDoor()
    phase=test.name
    for i=1,(test.presses or 0) do step(2,{[test.key]=true});step(12) end
    local firstZero=-1;local minGate=100000000;local maxAge=0
    for i=1,220 do
      step(1)
      local gate=heapGate();if gate<minGate then minGate=gate end
      if u(entry)==0 and firstZero<0 then firstZero=i end
      if i%20==0 then
        say('sample %s vi %d model %08X lastuse %d freeblock %d player %.1f %.1f %.1f',
          test.name,i,u(entry),u(entry+0x10),gate,f(pos[1]),f(pos[1]+4),f(pos[1]+8))
      end
    end
    if test.pause then step(2,{Start=true});step(15) end
    say('branch %s firstZero %d minFreeBlock %d finalModel %08X',test.name,firstZero,minGate,u(entry))
    phase=''
  end
  memorysavestate.loadcorestate(base)
  findDoor()
  local forced=false
  local forcedHook=event.onmemoryexecute(function()
    if not forced then
      memory.write_u32_be(A(entry),0,D)
      forced=true
      say('FORCED_DIAGNOSTIC model pointer cleared at player-update start')
    end
  end,0x80297584,'dog_cache_forced_once')
  phase='forced_diagnostic';step(15);phase=''
  pcall(event.unregisterbyid,forcedHook)
  say('forced branch fired %s finalModel %08X',tostring(forced),u(entry))
  memorysavestate.removestate(base)
  say('phase,event,vi,model,x,y,z')
  for _,e in ipairs(events) do say('%s,%s,%d,%08X,%.2f,%.2f,%.2f',table.unpack(e)) end
  say('LuaBatchCompleted true')
end,debug.traceback)
for _,id in ipairs(ids) do pcall(event.unregisterbyid,id) end
if not ok then say('ERROR %s',tostring(err)) end
file:close();client.exit()
