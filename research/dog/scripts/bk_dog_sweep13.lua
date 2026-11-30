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
setxzb(bits(2149.478271),bits(1689.189087)); for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(243),D) end; NB(200)
local TROT=os.getenv('DOG_NOTROT')~='1'
if TROT then for i=1,6 do stepw({Z=true},nil,0,3) end; for i=1,3 do stepw({Z=true,['C Left']=true},nil,0,3) end; for i=1,14 do stepw({Z=true},nil,0,3) end else for i=1,10 do stepw({},nil,0,3) end end
P('info,state %d pos %.3f %.3f %.3f',u(STATE),f(POS),f(POS+4),f(POS+8))
local S0=memorysavestate.savecorestate()

-- sweep13 (Claude 2026-11-29): self-timed double tap. An early A is a safe hop in the wedge; is the NEXT pop a fixed number of updates after that A press?
-- Part A: first A at update a1 (held AH), stick stays on H1; report the next pop (update, depth) -> K = pop - a1.
-- Part C: second early A at a1+K-e; next pop relative to the second press.
-- Part B: A on the pop update, stick switches from H1 to h2 d updates after the A press (d<0 = before).
local function L(name,def) local t={}; for v in (os.getenv(name) or def):gmatch('%S+') do t[#t+1]=tonumber(v) end; return t end
local ST=L('DOG_STARTS','0 0 240 60 200 100 260 140'); local H1L=L('DOG_H1','47 62'); local AHL=L('DOG_AHL','2 6 15')
local function start(si) memorysavestate.loadcorestate(S0); if not (ST[si]==0 and ST[si+1]==0) then place(ST[si],ST[si+1],240); for i=1,4 do stepw({Z=true},nil,0,3) end end end
local function outcome() local l=lzf(SN[1],SN[3]); return (SN[2]<-100) and 'V' or ((l<-60 and SN[2]>200) and 'S' or ((l<-60) and 'U' or 'F')) end
-- run with A pressed on the update sets in press (list of {from,to}); returns list of pops {update,depth}
local function run(H1,press,maxu,stopAfterPops) local pops={}; local py=SN[2]
  for k=1,maxu do local a=false; for _,p in ipairs(press) do if k>=p[1] and k<=p[2] then a=true end end
    stepw({Z=true,A=a},H1,127,3); if py>200 and SN[2]<py-80 then pops[#pops+1]={k,SN[2]}; if #pops>=stopAfterPops then break end end; py=SN[2]; if SN[2]<-150 then break end end
  return pops end
for si=1,#ST,2 do for _,H1 in ipairs(H1L) do
  start(si); local p0=run(H1,{},90,1); local P1=p0[1] and p0[1][1] or nil
  P('base,%d,%d,%d,pop %s,depth %.1f',ST[si],ST[si+1],H1,tostring(P1),p0[1] and p0[1][2] or 0)
  if P1 then
    local Ks={}
    for _,AH in ipairs(AHL) do for a1=3,P1-1 do start(si); local pp=run(H1,{{a1,a1+AH-1}},a1+110,1)
      local K=pp[1] and (pp[1][1]-a1) or nil; if AH==6 then Ks[a1]=K end
      P('A,%d,%d,%d,AH %d,a1 %d,early %d,pop %s,K %s,depth %.1f',ST[si],ST[si+1],H1,AH,a1,P1-a1,tostring(pp[1] and pp[1][1]),tostring(K),pp[1] and pp[1][2] or 0) end end
    for _,e1 in ipairs({1,2,4,8}) do local a1=P1-e1; local K=Ks[a1]; if K then for e=1,6 do start(si); local a2=a1+K-e
      local pp=run(H1,{{a1,a1+5},{a2,a2+5}},a2+110,1)
      P('C,%d,%d,%d,a1 early %d,K %d,second early %d,pop %s,K2 %s,depth %.1f',ST[si],ST[si+1],H1,e1,K,e,tostring(pp[1] and pp[1][1]),tostring(pp[1] and (pp[1][1]-a2)),pp[1] and pp[1][2] or 0) end end end
    -- Part B: stick switch delay
    for _,h2 in ipairs({95,101,110}) do local res={}
      for d=-4,10 do start(si); local py=SN[2]
        for k=1,P1+45 do local hd=(k>=P1+d) and h2 or H1; stepw({Z=true,A=(k>=P1 and k<P1+15)},hd,127,3); if SN[2]<-150 then break end end
        res[#res+1]=string.format('%d:%s',d,outcome()) end
      P('B,%d,%d,%d,h2 %d,%s',ST[si],ST[si+1],H1,h2,table.concat(res,' ')) end
  end end end
P('DONE'); O:close(); sf:close(); client.exit()
