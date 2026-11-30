-- PAL ordinary-input navigation probe. Reads RAM, sends controller input, and saves a checkpoint only.
local OUT = (os.getenv('BK_DOG_WALK_OUT') or 'E:/banjo/research/dog/ordinary-route-probe-legacy-20261026') .. '/'
local STATE = os.getenv('BK_DOG_WALK_STATE') or 'E:/banjo/research/810/human-queue-setup-2026-10-05/window-sill-jump-screen1/ordinary-sill.State'
local D = 'RDRAM'
local P, CAM, MAP, MODE = 0x37CF70, 0x280CE4, 0x37F2C5, 0x37F2B4
local FRONT_X, FRONT_Z = 2515, 1311
local function f(p) return memory.readfloat(p, true, D) end
local function u8(p) return memory.read_u8(p, D) end
local function u32(p) return memory.read_u32_be(p, D) end
local function xyz() return f(P), f(P+4), f(P+8) end
local function dist() local x,_,z=xyz(); return math.sqrt((FRONT_X-x)^2+(FRONT_Z-z)^2) end
local function step(sx,sy,buttons)
  joypad.setanalog({['X Axis']=math.floor(sx+0.5),['Y Axis']=math.floor(sy+0.5)},1)
  joypad.set(buttons or {},1)
  emu.frameadvance()
end
local function wrap(a) return (a+180)%360-180 end
local atan2 = math.atan2 or math.atan
local trace = assert(io.open(OUT..'trace.csv','w'))
trace:write('vi,map,mode,x,y,z,camera_yaw,distance\n')
local function row(i)
  local x,y,z=xyz()
  trace:write(string.format('%d,%02X,%d,%.6f,%.6f,%.6f,%.6f,%.6f\n',i,u8(MAP),u32(MODE),x,y,z,f(CAM),dist()))
end
local status = assert(io.open(OUT..'status.txt','w'))
local hash = string.upper((gameinfo.getromhash() or ''):gsub('^SHA1:',''))
assert(hash=='BB359A75941DF74BF7290212C89FBC6E2C5601FE','wrong PAL ROM')
client.unpause(); client.speedmode(800)
savestate.load(STATE)
row(0)
local startmap,startmode = u8(MAP),u32(MODE)
if startmap ~= 0x93 or startmode ~= 3 then
  status:write(string.format('incompatible state map=%02X mode=%d\n',startmap,startmode))
else
  local best,best_i = dist(),0
  local reason='limit'
  for i=1,900 do
    local x,_,z=xyz()
    local want=math.deg(atan2(FRONT_X-x,FRONT_Z-z))
    local rel=math.rad(wrap(want-(f(CAM)+180)))
    step(-120*math.sin(rel),120*math.cos(rel),{})
    if i%10==0 then row(i); trace:flush() end
    if u8(MAP)~=0x93 or u32(MODE)~=3 then reason='map-or-mode-change'; break end
    local d=dist()
    if d<best-2 then best,best_i=d,i end
    if d<140 then
      for _=1,20 do step(0,0,{}) end
      savestate.save(OUT..'ordinary-front.State')
      reason='front-reached'; break
    end
    if i-best_i>100 then reason='stalled'; break end
  end
  local x,y,z=xyz()
  status:write(string.format('reason=%s startmap=%02X startmode=%d endmap=%02X endmode=%d\n',reason,startmap,startmode,u8(MAP),u32(MODE)))
  status:write(string.format('best_distance=%.3f best_vi=%d end_xyz=%.3f,%.3f,%.3f\n',best,best_i,x,y,z))
end
trace:close(); status:write('LuaBatchCompleted\n'); status:close(); client.pause()
