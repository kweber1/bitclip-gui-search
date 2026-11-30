-- Claude 2026-11-28: LIVE RECORDING for DoG skip (NTSC 1.0). Head copied from bk_c810_auto18lag.lua (gets into MAP_93 fast), then Banjo is PLACED
-- in front of the Door of Grunty (DIAGNOSTIC) and the user plays at normal speed. Every frame: inputs + position/speed/state/camera -> live-inputs-*.csv.
-- Keys: L = restart at the door (new try), K = save a state. Passing the door plane saves PASSED-*.State.
-- Claude 2026-11-25: BizHawk NTSC 1.0 check of the s38 'seg' route from the user's state use-2 (twirls + right-away punch cancels).
-- Start: position bits written + the console's full camera block (DIAGNOSTIC placement); then real inputs only.
-- Twirl: C-Up, wait 40 VI, look up (stick up 30 VI), then up + left/right until the facing target equals the planned bits, release,
-- C-Up out. Each step of a lag-free twirl is 3 degrees; a lag update makes 4.5 (reported). Punch cancel: B 2 VI, A 6 VI, wait 100 VI.
local DIR0=(debug.getinfo(1,"S").source:match("^@(.*[/\\])") or "")
local OUT=DIR0.."..\\research\\ntsc\\s38check\\"
local D='RDRAM'
local function u(a) return memory.read_u32_be(a%0x800000,D) end
local function f(a) return memory.readfloat(a%0x800000,true,D) end
local POS=0x37C5A0; local VEL=0x37C4B8; local YAW=0x37C690; local STATE=0x37D164; local CAMY=0x280EC4
local PC={POS,POS+0x10,POS-0x378,POS-0x388}
pcall(client.speedmode,6400); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,true)
if movie.isloaded() then movie.stop() end
local TAG=os.getenv('C810_TAG') or 'x'
local sf=assert(io.open(OUT..'c810-auto-'..TAG..'.txt','w'))
local function W(fmt,...) sf:write(string.format(fmt,...)..'\n'); sf:flush() end
local function stk(b,x,y) joypad.setanalog({['X Axis']=x or 0,['Y Axis']=y or 0},1); joypad.set(b or {},1); emu.frameadvance() end
local function NB(n,b) for i=1,n do stk(b) end end
local function setxzb(xb,zb) for _,a in ipairs(PC) do memory.write_u32_be(a,xb,D); memory.write_u32_be(a+8,zb,D) end
  memory.writefloat(VEL,0,true,D); memory.writefloat(VEL+4,0,true,D); memory.writefloat(VEL+8,0,true,D) end
local CA={0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,2,65536,1113427968,1172148224,0,0,0,0,0,0,1135542272,1135542272,1135542272,1135542272,1135542272,1135542272,67108864,0,3292381184,3278700544,1149435904,0,1076979840,1119647171,0,0,0,0,2151046172,0,0,0,0,0,1134433924,1138247622,3279964652,0,1134433924,1138247622,3279964652,0,1135232649,1126076971,0,1124204544,1120403456,1121714176,1127481344,1094713344,1092616192,1123024896,1123024896,1146388480,1147207680,1136361472,3198166016,0,3269287539,0,1114510503,0,3269287545,0,1114510509,0,3071069388,915197132,0,1076887552,1094713344,0,0,0,0,1071644672,1081081856,285278209,0,0,3204555843,3200240753,3211615212,0,3204555843,1052757105,3211615212,0,1057072195,1052757105,3211615212,0,1057072195,3200240753,3211615212,0,0,3200240753,3211615212,0,0,0,0,0,0,0,0,0,0,0,0,0,2151046526,0,0,0,1137785696,0,0,0,0,0,0,0,0,0,0,0,1135726430,1138247622,3283258695,0,1135726430,1138247622,3283258695,1148846080,1148846080,0,1076887552,1094713344,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,16777216,0,0,0,0,0,0,0,0,0,0,0,1119647171,0,3290684762,1114839137,1149386428,3290748082,1115341008,1149399908,3281954182,1122242568,1150046822,1059779773,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4294967295,0,0,0,0,0,0,0,0,0,0,720896,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1135726430,1138247622,3283258695,1135290155,1127930790,0,1137169376,1135050752,1091505056,0,1128364308,0,1135726430,1138247622,3283258695,1135290155,1127930790,0,0,67108864}
local CB={133376,550,600,150,850,900,375,1100,1150,675}
savestate.load(DIR0..'..\\research\\ntsc\\us10-start.State'); NB(30)
memory.write_u32_be(0x37C3A0,0xFFFFFFFF,D); NB(10)
setxzb(0xC28C0000,0x44160000); NB(1800)
setxzb(1115611680,1142516335); memory.write_u32_be(YAW,1134564376,D); memory.write_u32_be(YAW+4,1134564376,D); NB(600)
local CA18={0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,0,1059481190,0,0,1106247680,0,0,16777216,2,65536,1113518080,1172238336,0,0,0,0,0,0,1135542272,1135542272,1135542272,1135542272,1135542272,1135542272,33554432,0,3292381184,3278700544,1149435904,0,1076979840,1119647171,0,0,0,0,2151046172,0,0,0,0,0,1135597135,1138247622,3282828700,0,1135597135,1138247622,3282828700,0,1135233534,1126384861,0,1124204544,1120403456,1121714176,1127481344,1094713344,1092616192,1123024896,1123024896,1146388480,1147207680,1136361472,1123289368,0,3264772047,0,1119270903,0,3264772053,0,1119270909,0,3069601314,0,0,1076887552,1094713344,0,0,0,0,1071644672,1081081856,285278209,0,0,3204555843,3200240753,3211615212,0,3204555843,1052757105,3211615212,0,1057072195,1052757105,3211615212,0,1057072195,3200240753,3211615212,0,0,3200240753,3211615212,0,0,0,0,0,0,0,0,0,0,0,0,0,2151046526,0,0,0,1136945402,0,0,0,0,0,0,0,0,0,0,0,1135726430,1138247622,3283258695,0,1135726430,1138247622,3283258695,1148846080,1148846080,0,1076887552,1094713344,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,16777216,0,0,0,0,0,0,0,0,0,0,0,1119647171,0,3290684762,1114839137,1149386428,3290748082,1115341008,1149399908,3281954182,1122242568,1150046822,1059779773,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4294967295,0,0,0,0,0,0,0,0,0,0,720896,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1135726430,1138247622,3283258695,1135290155,1127930790,0,1137169376,1135050752,1091505056,0,1128364308,0,1135726430,1138247622,3283258695,1135290155,1127930790,0,0,67108864}
local CB18={133376,550,600,150,850,900,375,1100,1150,675}
for i=1,#CA18 do memory.write_u32_be(0x37D840+(i-1)*4,CA18[i],D) end
for i=1,#CB18 do memory.write_u32_be(0x37C060+(i-1)*4,CB18[i],D) end
memory.write_u32_be(CAMY,CA18[(0x37D96C-0x37D840)/4+1],D); NB(60)
do local ns=os.getenv('C810_NEWSTART')   -- another start: 'xbits zbits yawbits' written from state 18, then the camera settles by itself
  if ns then local a={}; for t in ns:gmatch('%S+') do a[#a+1]=tonumber(t) end; setxzb(a[1],a[2]); if a[4] then for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,a[4],D) end end; memory.write_u32_be(YAW,a[3],D); memory.write_u32_be(YAW+4,a[3],D); NB(900)
    local cs=tonumber(os.getenv('C810_CAMSETBITS') or ''); if cs then W('camera yaw before set: %.6f bits %d',f(CAMY),u(CAMY)); memory.write_u32_be(CAMY,cs,D); NB(30) end end end   -- 4th value: height bits; C810_CAMSETBITS: camera yaw read from the console (2026-11-27)

local spack,sunpack=string.pack,string.unpack
local function bits(x) return (sunpack('<I4',spack('<f',x))) end
local OUT='E:/banjo/research/dog/skip-ntsc-20261127/live/'
local DX,DZ,NX,NZ=0.29,0.957,-0.957,0.29
local function place(a,l,y) local x,z=2123+DX*a+NX*l,1431+DZ*a+NZ*l; setxzb(bits(x),bits(z)); for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(y),D) end end
place(0,160,245); NB(400)
local note=assert(io.open(OUT..'live-notes.txt','a')); local function N(s) note:write(os.date('%H:%M:%S ')..s..'\n'); note:flush() end
pcall(client.invisibleemulation,false); pcall(client.speedmode,100); pcall(client.SetSoundOn,true); client.unpause()
local START=memorysavestate.savecorestate()
local logf=OUT..'live-inputs-'..os.date('%H%M%S')..'.csv'; local log=assert(io.open(logf,'w'))
log:write('try,vi,sx,sy,A,B,Z,CU,CD,CL,CR,R,L,S,x,y,z,xb,yb,zb,vx,vy,vz,st,yaw,cam,camx,camy,camz,lz,al\n'); N('session start, log '..logf)
local try,vi,nk,lastk,lastl,passed=1,0,0,false,false,false
while true do
  local j=joypad.get(1) or {}; vi=vi+1; local x,y,z=f(POS),f(POS+4),f(POS+8); local l=(x-2123)*NX+(z-1431)*NZ; local a=(x-2123)*DX+(z-1431)*DZ
  log:write(string.format('%d,%d,%s,%s,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%.4f,%.4f,%.4f,%08X,%08X,%08X,%.3f,%.3f,%.3f,%X,%.4f,%.4f,%.3f,%.3f,%.3f,%.3f,%.3f\n',try,vi,
    tostring(j['X Axis'] or 0),tostring(j['Y Axis'] or 0),j.A and 1 or 0,j.B and 1 or 0,j.Z and 1 or 0,j['C Up'] and 1 or 0,j['C Down'] and 1 or 0,j['C Left'] and 1 or 0,j['C Right'] and 1 or 0,j.R and 1 or 0,j.L and 1 or 0,j.Start and 1 or 0,
    x,y,z,u(POS),u(POS+4),u(POS+8),f(VEL),f(VEL+4),f(VEL+8),u(STATE),f(YAW),f(CAMY),f(0x280EB0),f(0x280EB4),f(0x280EB8),l,a))
  if vi%50==0 then log:flush() end
  if not passed and l<-60 then passed=true; local p=OUT..string.format('PASSED-try%d-%s.State',try,os.date('%H%M%S')); savestate.save(p); N(string.format('try %d PASSED THE DOOR at frame %d (%.3f, %.3f, %.3f) -> %s',try,vi,x,y,z,p)); log:flush() end
  local inp=input.get()
  local k=inp['K']==true; if k and not lastk then nk=nk+1; savestate.save(OUT..'user-K'..nk..'-'..os.date('%H%M%S')..'.State'); N(string.format('try %d frame %d: K save %d at (%.3f, %.3f, %.3f)',try,vi,nk,x,y,z)) end; lastk=k
  local r=inp['L']==true; if r and not lastl then N(string.format('try %d ended at frame %d at (%.3f, %.3f, %.3f), passed %s',try,vi,x,y,z,tostring(passed))); try=try+1; vi=0; passed=false; memorysavestate.loadcorestate(START); log:flush() end; lastl=r
  gui.text(10,10,string.format('X %.2f  Y %.2f  Z %.2f',x,y,z)); gui.text(10,28,string.format('try %d  frame %d   L = restart   K = save state (%d)%s',try,vi,nk,passed and '   PASSED THE DOOR!' or ''))
  emu.frameadvance()
end
