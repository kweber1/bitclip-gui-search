-- Claude 2026-11-25: BizHawk NTSC 1.0 check of the 15-move route to the new clip spot (-44.9247856, 658.139587); from bk_s38_use2_r10.lua from the user's state use-2 (twirls + right-away punch cancels).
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
local sf=assert(io.open(OUT..'c810-r15-check.txt','w'))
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
setxzb(3259259716,1143510239); memory.write_u32_be(YAW,1133847150,D); memory.write_u32_be(YAW+4,1133847150,D); NB(600)
for i=1,#CA do memory.write_u32_be(0x37D840+(i-1)*4,CA[i],D) end
for i=1,#CB do memory.write_u32_be(0x37C060+(i-1)*4,CB[i],D) end
memory.write_u32_be(CAMY,CA[(0x37D96C-0x37D840)/4+1],D); NB(60)
W('start: (%.6f, %.6f, %.6f) bits %d %d yaw %d',f(POS),f(POS+4),f(POS+8),u(POS),u(POS+8),u(YAW))
local function twirl(dir,yb)   -- dir +1 = left (facing up), -1 = right
  NB(2,{['C Up']=true}); NB(40); NB(30,{},0,127); local v=0; local steps=0; local last=u(YAW+4)
  while u(YAW+4)~=yb and v<3000 do stk({},dir>0 and -127 or 127,127); v=v+1; if u(YAW+4)~=last then steps=steps+1; last=u(YAW+4) end end
  local ok=(u(YAW+4)==yb); NB(10); NB(2,{['C Up']=true}); NB(80)
  W('  twirl %s: %s after %d steps, facing %.6f bits %d (plan %d)',dir>0 and 'left' or 'right',ok and 'reached' or 'NOT REACHED',steps,f(YAW),u(YAW),yb); return ok end
local R={{-1,1125598428,3,3258680653,1143444218},{1,1126188252,1,3258545187,1143420612},{1,1126581468,1,3258449975,1143396258},{1,1127957724,3,3258602200,1143321669},{-1,1125795036,1,3258427917,1143299067}}
local good=true
for i,r in ipairs(R) do
  if not twirl(r[1],r[2]) then good=false; break end
  for c=1,r[3] do NB(2,{B=true}); NB(6,{A=true}); NB(100) end
  local m=(u(POS)==r[4] and u(POS+8)==r[5])
  W('run %d: %d cancels -> (%.6f, %.6f, y %.6f) bits %d %d (plan %d %d) %s',i,r[3],f(POS),f(POS+8),f(POS+4),u(POS),u(POS+8),r[4],r[5],m and 'EXACT' or 'MISS')
  savestate.save(OUT..string.format('c810-r15-run%d.State',i)); if not m then good=false; break end end
if good then twirl(1,1126384860); savestate.save(OUT..'c810-r15-before-final.State'); W('ready for the final egg-lag cancel at (%.6f, %.6f) facing %.6f',f(POS),f(POS+8),f(YAW)) end
W('DONE'); sf:close(); client.exit()
