-- Diagnostic PAL feasibility check: can ordinary jump input from a placed,
-- grounded DoG-room seam reproduce the previous velocity-assisted fall?
-- Placement is a fixture and is NOT a playable setup.
local OUT='E:/banjo/research/dog/pal-repeatability-20261025/'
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
local csv=assert(io.open(OUT..'grounded-seam-summary.csv','w'))
csv:write('spot,offset,action,settled_ground,settled_x,settled_y,settled_z,min_y,max_y,final_y,final_x,final_z,deep_fall,mode\n')
local ok,err=xpcall(function()
  local spots={{'E091',1871.3448486328125,301.5981140136719,1122.486328125},
               {'E125',2085.262939453125,301.4465026855469,1839.71728515625}}
  for _,p in ipairs(spots) do
    for _,dx in ipairs({-0.25,0,0.25}) do
      savestate.load(FIX);client.unpause()
      assert(u(0x383FB4)==0x93,'MAP 0x93 required')
      for _,a in ipairs(POS) do wf(a,p[2]+dx);wf(a+4,p[3]+2);wf(a+8,p[4]) end
      wf(0x37CE88,0);wf(0x37CE8C,0);wf(0x37CE90,0)
      run(40)
      local base=memorysavestate.savecorestate()
      for _,act in ipairs({'neutral','jump'}) do
        memorysavestate.loadcorestate(base)
        local sx,sy,sz=f(0x37CF70),f(0x37CF74),f(0x37CF78)
        local ground=b(0x37CC49)
        local miny,maxy=sy,sy
        for i=1,120 do step((act=='jump' and i<=2) and {A=true} or {})
          local y=f(0x37CF74);if y<miny then miny=y end;if y>maxy then maxy=y end
        end
        csv:write(string.format('%s,%.2f,%s,%d,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f,%d,%d\n',
          p[1],dx,act,ground,sx,sy,sz,miny,maxy,f(0x37CF74),f(0x37CF70),f(0x37CF78),miny<sy-150 and f(0x37CF74)<sy-150 and 1 or 0,u(0x37F2B4)))
        csv:flush()
      end
      memorysavestate.removestate(base)
    end
  end
  csv:write('LuaBatchCompleted true\n')
end,debug.traceback)
if not ok then csv:write('ERROR '..tostring(err)..'\n') end
csv:close();client.exit()
