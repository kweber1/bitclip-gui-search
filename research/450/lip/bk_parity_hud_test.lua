-- Claude 2026-11-24: even/odd update HUD for BK PAL (640 room, 450ws lip spot).
-- Plays the 450ws movie fast to frame HUD_START (Banjo floating at the spot before the swim to the eyes),
-- stops the movie so you have control, saves a named state there, then draws every frame:
--   update counter (gGlobalTimer 0x80275478) and EVEN/ODD for the picture on screen,
--   which floor check runs that update when Banjo is more than 120 above the floor (code_94A20.c func_8031C29C),
--   and where the route's swim lands if you pause on that picture (odd -> 134, even -> 143; only from this float spot).
-- Keyboard: Insert = back to the float start.
local START=tonumber(os.getenv('HUD_START') or '2150')
local STATEFILE=os.getenv('HUD_STATE')
local STATUS=os.getenv('HUD_STATUS')
local D='RDRAM'
local function u(a) return memory.read_u32_be(a,D) end
local function f(a) return memory.readfloat(a,true,D) end
local function status(s) if STATUS then local h=io.open(STATUS,'a'); if h then h:write(os.date('%H:%M:%S ')..s..'\n'); h:close() end end end

client.unpause()
pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
while emu.framecount()<START do emu.frameadvance() end
pcall(client.invisibleemulation,false); pcall(emu.limitframerate,true)
movie.stop()
pcall(client.SetSoundOn,true)
local S=memorysavestate.savecorestate()
if STATEFILE then pcall(savestate.save,STATEFILE) end
status(string.format('ready at frame %d, gt %d, x %.2f z %.2f', emu.framecount(), u(0x275478), f(0x37CF70), f(0x37CF78)))

local prev=nil; local insWas=false; local nloop=0
while true do
  local keys=input.get()
  if keys['Insert'] and not insWas then memorysavestate.loadcorestate(S); prev=nil end
  insWas=keys['Insert'] and true or false
  local g=u(0x275478)
  local shown=prev or g          -- the picture on screen is one frame behind RAM
  prev=g
  local odd=(shown%2==1)
  local col=odd and 0xFF3070E0 or 0xFFE07018
  gui.drawBox(2,2,186,48,0xC0000000,0xC0000000)
  gui.drawText(6,4,string.format('UPDATE %d  %s',shown,odd and 'ODD' or 'EVEN'),col,0x00000000,14)
  gui.drawText(6,20,odd and 'floor check: DOWN ray (to -390)' or 'floor check: NEAR ray (floor +-70)',0xFFFFFFFF,0x00000000,10)
  gui.drawText(6,33,odd and 'pause here + route swim -> 134' or 'pause here + route swim -> 143',col,0x00000000,10)
  gui.drawText(6,224,string.format('x %.2f  y %.2f  z %.2f  st %X   [Insert = restart]',f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34)),0xFFFFFFFF,0xA0000000,9)
  emu.frameadvance(); nloop=nloop+1
  if nloop==61 or nloop==62 then client.screenshot(os.getenv('HUD_SHOT')..nloop..'.png') end
  if nloop==63 then status('loop ok'); client.exit() end
end
