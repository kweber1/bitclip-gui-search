-- Ordinary-input continuation from MAP93 sill; read-only RDRAM.
local OUT='E:/banjo/research/dog/ordinary-sill-two-stage-20261026/'
local STATE='E:/banjo/research/810/human-queue-setup-2026-10-05/window-sill-jump-screen1/ordinary-sill.State'
local D='RDRAM'
local P,CAM,MAP,MODE=0x37CF70,0x280CE4,0x37F2C5,0x37F2B4
local function f(p) return memory.readfloat(p,true,D) end
local function u8(p) return memory.read_u8(p,D) end
local function u32(p) return memory.read_u32_be(p,D) end
local function wrap(a) return (a+180)%360-180 end
local function dist(x,z) return math.sqrt((2515-x)^2+(1311-z)^2) end
local function step(heading)
  local rel=math.rad(wrap(heading-(f(CAM)+180)))
  joypad.setanalog({['X Axis']=math.floor(-120*math.sin(rel)+0.5),['Y Axis']=math.floor(120*math.cos(rel)+0.5)},1)
  joypad.set({A=false},1)
  emu.frameadvance()
end
client.unpause(); client.speedmode(800)
local hash=string.upper((gameinfo.getromhash() or ''):gsub('^SHA1:',''))
assert(hash=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','wrong PAL ROM')
local out=assert(io.open(OUT..'results.csv','w'))
out:write('drop_vi,heading,vi,start_distance,best_distance,best_vi,end_x,end_y,end_z,end_map,end_mode\n')
for _,drop in ipairs({70,90,120}) do
  for _,heading in ipairs({0,30,45,60,90,120}) do
    savestate.load(STATE)
    assert(u8(MAP)==0x93 and u32(MODE)==3,'source not normal MAP93')
    for i=1,drop do step(0) end
    local x,y,z=f(P),f(P+4),f(P+8)
    local start=dist(x,z)
    local best,best_vi=start,0
    local vi=0
    for i=1,360 do
      step(heading); vi=i
      x,y,z=f(P),f(P+4),f(P+8)
      local d=dist(x,z)
      if d<best then best,best_vi=d,i end
      if u8(MAP)~=0x93 or u32(MODE)~=3 then break end
    end
    out:write(string.format('%d,%d,%d,%.3f,%.3f,%d,%.3f,%.3f,%.3f,%02X,%d\n',drop,heading,vi,start,best,best_vi,x,y,z,u8(MAP),u32(MODE)))
    out:flush()
  end
end
out:close()
local status=assert(io.open(OUT..'status.txt','w'))
status:write('branches=18 no_RAM_writes ordinary_input\nLuaBatchCompleted\n')
status:close(); client.pause()
