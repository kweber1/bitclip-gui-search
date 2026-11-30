-- Controller-only heading/jump survey from a PAL BizHawk 2.3.2 ordinary-input sill state.
local OUT='E:/banjo/research/dog/ordinary-sill-heading-survey-20261026/'
local STATE='E:/banjo/research/810/human-queue-setup-2026-10-05/window-sill-jump-screen1/ordinary-sill.State'
local D='RDRAM'
local P,CAM,MAP,MODE=0x37CF70,0x280CE4,0x37F2C5,0x37F2B4
local function f(p) return memory.readfloat(p,true,D) end
local function u8(p) return memory.read_u8(p,D) end
local function u32(p) return memory.read_u32_be(p,D) end
local function wrap(a) return (a+180)%360-180 end
local function dist(x,z) return math.sqrt((2515-x)^2+(1311-z)^2) end
local function step(heading,jump)
  local rel=math.rad(wrap(heading-(f(CAM)+180)))
  joypad.setanalog({['X Axis']=math.floor(-120*math.sin(rel)+0.5),['Y Axis']=math.floor(120*math.cos(rel)+0.5)},1)
  joypad.set({A=jump},1)
  emu.frameadvance()
end
client.unpause(); client.speedmode(800)
local hash=string.upper((gameinfo.getromhash() or ''):gsub('^SHA1:',''))
assert(hash=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','wrong PAL ROM')
local results=assert(io.open(OUT..'results.csv','w'))
local trace=assert(io.open(OUT..'trace.csv','w'))
results:write('heading,jump,vi,reason,start_distance,best_distance,best_vi,end_x,end_y,end_z,min_y,max_y,end_map,end_mode\n')
trace:write('heading,jump,vi,x,y,z,distance,map,mode\n')
for _,heading in ipairs({0,45,90,135,180,225,270,315}) do
  for _,jump in ipairs({false,true}) do
    savestate.load(STATE)
    local x,y,z=f(P),f(P+4),f(P+8)
    assert(u8(MAP)==0x93 and u32(MODE)==3,'source state is not normal MAP93 play')
    local start=dist(x,z)
    local best,best_vi=start,0
    local min_y,max_y=y,y
    local reason='limit'
    local vi=0
    for i=1,240 do
      step(heading,jump and i<=5)
      vi=i
      x,y,z=f(P),f(P+4),f(P+8)
      if y<min_y then min_y=y end
      if y>max_y then max_y=y end
      local d=dist(x,z)
      if d<best then best,best_vi=d,i end
      if i%10==0 then
        trace:write(string.format('%d,%s,%d,%.6f,%.6f,%.6f,%.6f,%02X,%d\n',heading,tostring(jump),i,x,y,z,d,u8(MAP),u32(MODE)))
      end
      if u8(MAP)~=0x93 or u32(MODE)~=3 then reason='map-or-mode-change'; break end
    end
    results:write(string.format('%d,%s,%d,%s,%.3f,%.3f,%d,%.3f,%.3f,%.3f,%.3f,%.3f,%02X,%d\n',heading,tostring(jump),vi,reason,start,best,best_vi,x,y,z,min_y,max_y,u8(MAP),u32(MODE)))
    results:flush(); trace:flush()
  end
end
results:close(); trace:close()
local status=assert(io.open(OUT..'status.txt','w'))
status:write('branches=16 frames_per_branch=240 source=ordinary-sill.State no_RAM_writes\nLuaBatchCompleted\n')
status:close(); client.pause()
