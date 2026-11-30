-- Claude 2026-11-27: DoG skip sweep (NTSC 1.0). Head copied from bk_c810_auto18lag.lua (gets into MAP_93), then Banjo is PLACED in front of the Door of Grunty (DIAGNOSTIC) and real inputs follow.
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
local O=assert(io.open(os.getenv('DOG_OUT'),'w')); local function P(fmt,...) O:write(string.format(fmt,...)..'\n'); O:flush() end
local DX,DZ,NX,NZ=0.29,0.957,-0.957,0.29
local function lz() return (f(POS)-2123)*NX+(f(POS+8)-1431)*NZ end
local function al() return (f(POS)-2123)*DX+(f(POS+8)-1431)*DZ end
local function go(b,world) local a=math.rad(world-f(CAMY)+270); stk(b,math.floor(127*math.cos(a)+0.5),math.floor(127*math.sin(a)+0.5)) end
local function place(a,l,y) local x,z=2123+DX*a+NX*l,1431+DZ*a+NZ*l; setxzb(bits(x),bits(z)); for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(y),D) end end

P('info,map %X state %d',u(0x37E8F4),u(STATE))
local LAG=os.getenv('DOG_LAG')=='1'
local H1={}; for v in (os.getenv('DOG_H1') or '20 30 40'):gmatch('%S+') do H1[#H1+1]=tonumber(v) end
local H2={}; for v in (os.getenv('DOG_H2') or '50 65 80 95 110'):gmatch('%S+') do H2[#H2+1]=tonumber(v) end
local T1=tonumber(os.getenv('DOG_T1') or '21'); local T2=tonumber(os.getenv('DOG_T2') or '240'); local DT=tonumber(os.getenv('DOG_DT') or '3'); local AH=tonumber(os.getenv('DOG_AH') or '45')
place(205,50,245); NB(300); P('info,placed al %.2f lz %.2f y %.2f state %d cam %.3f',al(),lz(),f(POS+4),u(STATE),f(CAMY))
LAGF=LAG; NB(12,{Z=true}); for i=1,6 do stk({Z=true,['C Left']=true}) end; NB(30,{Z=true})
P('info,trot state %d al %.2f lz %.2f y %.2f',u(STATE),al(),lz(),f(POS+4))
local S0=memorysavestate.savecorestate()
for _,h1 in ipairs(H1) do memorysavestate.loadcorestate(S0); LAGF=LAG; local popped=false
  for t=1,T2 do go({Z=true},h1); local y=f(POS+4)
    if t%6==0 or y<200 then P('run,%d,%d,%.2f,%.2f,%.2f,%d,%.2f,%.4f,%.4f',h1,t,al(),lz(),y,u(STATE),f(CAMY),f(POS),f(POS+8)) end
    if y<200 and not popped then popped=true; P('pop,%d,%d,%.2f,%.2f,%.2f',h1,t,al(),lz(),y) end
    if popped and y<-300 then break end
    if not popped and t>=T1 and (t-T1)%DT==0 then local B=memorysavestate.savecorestate(); local a0,l0,y0=al(),lz(),y
      for _,h2 in ipairs(H2) do memorysavestate.loadcorestate(B); LAGF=LAG; local minl,miny,maxy,cy=999,9999,-9999,nil
        for k=1,140 do go({Z=true,A=(k<=AH)},h2); local l=lz(); local yy=f(POS+4); if l<minl then minl=l end; if yy<miny then miny=yy end; if yy>maxy then maxy=yy end
          if not cy and l<0 then cy=yy end; if yy<-400 then break end end
        P('try,%d,%d,%d,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%s,%.2f,%.2f,%.2f,%.2f,%d',h1,t,h2,a0,l0,y0,minl,miny,maxy,cy and string.format('%.2f',cy) or '',f(POS),f(POS+4),f(POS+8),lz(),u(STATE)) end
      memorysavestate.loadcorestate(B); memorysavestate.removestate(B); LAGF=LAG end end end
P('DONE'); O:close(); sf:close(); client.exit()
