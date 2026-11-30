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

-- 2026-11-28: replay of the user's N64 log (per update: dt, stick as a world heading, buttons), positions compared
local function f32(x) return (sunpack('<f',spack('<f',x))) end
local UPD,DTV=0,0
local SN={0,0,0,0,0}
event.onmemoryexecute(function() UPD=UPD+1; SN={f(POS),f(POS+4),f(POS+8),u(STATE),f(YAW)} end,0x8033DD04,'dog_upd')
event.onmemoryexecute(function() if DTV>0 then memory.writefloat(0x384480,f32(DTV/60.0),true,D); memory.write_u32_be(0x384484,DTV,D) end end,0x8033DD9C,'dog_dt')

-- 2026-11-28 sweep3: forced 3-VI updates (console lag), trot into the north corner at a fixed world heading; what happens (wedge / pop under the floor / climb)?
local function stepw(b,world,mag,dt) local x,y=0,0; if world then local e=math.rad(world-f(CAMY)+270); x=math.floor(mag*math.cos(e)+0.5); y=math.floor(mag*math.sin(e)+0.5) end
  DTV=dt; local u0=UPD; local n=0; repeat stk(b,x,y); n=n+1 until UPD>u0 or n>8 end
local function lzf(x,z) return (x-2123)*-0.957+(z-1431)*0.29 end

-- sweep11 (2026-11-29): jam into the corner with OTHER moves (walk/run, roll, beak barge, normal jump, trot jump). Does he pop? In what state? Can he recover afterwards?
local function lzf(x,z) return (x-2123)*-0.957+(z-1431)*0.29 end
local function L(name,def) local t={}; for v in (os.getenv(name) or def):gmatch('%S+') do t[#t+1]=tonumber(v) end; return t end
setxzb(bits(2149.478271),bits(1689.189087)); for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(243),D) end; NB(200)
for i=1,10 do stepw({},nil,0,3) end; local SW=memorysavestate.savecorestate()          -- standing, not in trot
for i=1,6 do stepw({Z=true},nil,0,3) end; for i=1,3 do stepw({Z=true,['C Left']=true},nil,0,3) end; for i=1,14 do stepw({Z=true},nil,0,3) end; local ST=memorysavestate.savecorestate()   -- trot idle
local ALS=L('DOG_AL','180 220 260 300'); local LZS=L('DOG_LZ','60 100'); local HS=L('DOG_HD','47 62'); local T0=L('DOG_T0','3 6 9 12 16')
local MODES={}; for v in (os.getenv('DOG_MODES') or 'W R G J T'):gmatch('%S+') do MODES[#MODES+1]=v end
local function btn(mode,k,t0)
  if mode=='W' then return {} end
  if mode=='R' then return {B=(k>=t0 and k<t0+2)} end                                  -- roll: B while running
  if mode=='G' then return {Z=(k>=t0),B=(k>=t0+3)} end                                 -- beak barge: Z then Z+B held
  if mode=='J' then return {A=(k>=t0 and k<t0+12)} end                                 -- normal jump
  if mode=='T' then return {Z=true,A=(k>=t0 and k<t0+12)} end                          -- trot jump
  return {} end
local PATS={'-','AAAAAAAAAAAA','A--BBB','BBB','A-A-A-A-A-A','ZZZZZZ','-AAAAAAAAAA'}
local function pb(c) return {A=(c=='A'),B=(c=='B'),Z=(c=='Z')} end
for _,mode in ipairs(MODES) do for _,al0 in ipairs(ALS) do for _,lz0 in ipairs(LZS) do for _,h in ipairs(HS) do for _,t0 in ipairs((mode=='W') and {0} or T0) do
  memorysavestate.loadcorestate(mode=='T' and ST or SW); local x,z=2123+0.29*al0-0.957*lz0,1431+0.957*al0+0.29*lz0
  setxzb(bits(x),bits(z)); for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(243),D) end; for i=1,8 do stepw({Z=(mode=='T')},nil,0,3) end
  local py=SN[2]; local p=nil; local prev=memorysavestate.savecorestate(); local sts={}; local lasts=-1; local air=0; local maxy=-999; local pre={0,0,0,0}
  for k=1,110 do local keep=memorysavestate.savecorestate(); pre={SN[1],SN[2],SN[3],SN[4]}; stepw(btn(mode,k,t0),h,127,3)
    if SN[4]~=lasts then sts[#sts+1]=string.format('%d@%d',SN[4],k); lasts=SN[4] end; if SN[2]>241 and SN[2]<290 then air=air+1 end
    if py>200 and SN[2]<py-80 then p=k; memorysavestate.removestate(prev); prev=keep; break end
    memorysavestate.removestate(prev); prev=keep; py=SN[2]; if SN[2]<-100 then break end end
  P('run,%s,%d,%d,%d,%d,pop %s,pre %.1f %.1f %.1f st %d,post %.1f %.1f %.1f st %d lz %.1f,pinned %d,states %s',mode,al0,lz0,h,t0,tostring(p),pre[1],pre[2],pre[3],pre[4],SN[1],SN[2],SN[3],SN[4],lzf(SN[1],SN[3]),air,table.concat(sts,' '):sub(1,90))
  if p then local base=memorysavestate.savecorestate()
    for _,h2 in ipairs({95,60}) do for _,pat in ipairs(PATS) do memorysavestate.loadcorestate(base); local my=-9999; local s2={}; local l2=-1
      for j=1,45 do local c=pat:sub(j,j); stepw(pb(c),h2,127,3); if SN[2]>my then my=SN[2] end; if SN[4]~=l2 then s2[#s2+1]=string.format('%d@%d',SN[4],j); l2=SN[4] end; if SN[2]<-200 then break end end
      local l=lzf(SN[1],SN[3]); local r=(SN[2]<-100) and 'V' or ((l<-60 and SN[2]>200) and 'S' or ((l<-60) and 'U' or 'F'))
      P('rec,%s,%d,%d,%d,%d,%d,%s,%s,max y %.1f,end %.1f %.1f %.1f,states %s',mode,al0,lz0,h,t0,h2,pat,r,my,SN[1],SN[2],SN[3],table.concat(s2,' '):sub(1,60)) end end
    memorysavestate.removestate(base) end
  memorysavestate.removestate(prev) end end end end end
P('DONE'); O:close(); sf:close(); client.exit()
