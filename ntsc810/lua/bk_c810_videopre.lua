-- Claude 2026-11-27: VIDEO copy of bk_c810_auto18lag.lua (screenshot every VI to C810_VID, then the final cancel recorded too).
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
pcall(client.speedmode,6400); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,false)
if movie.isloaded() then movie.stop() end
local TAG=os.getenv('C810_TAG') or 'x'
local sf=assert(io.open(OUT..'c810-auto-'..TAG..'.txt','w'))
local function W(fmt,...) sf:write(string.format(fmt,...)..'\n'); sf:flush() end
local function stk(b,x,y) joypad.setanalog({['X Axis']=x or 0,['Y Axis']=y or 0},1); joypad.set(b or {},1); emu.frameadvance(); if REC then FN=FN+1; client.screenshot(string.format('%s%s_%06d.png',VD,PFX,FN)); tf:write(string.format('%s,%d,%s,%.6f,%.6f,%.6f,%.6f,%d\n',PFX,FN,CUR,memory.readfloat(0x37C5A0,true,'RDRAM'),memory.readfloat(0x37C5A4,true,'RDRAM'),memory.readfloat(0x37C5A8,true,'RDRAM'),memory.readfloat(0x37C690,true,'RDRAM'),memory.read_u32_be(0x37D164,'RDRAM'))) end end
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
W('start: (%.6f, %.6f, %.6f) bits %d %d yaw %d',f(POS),f(POS+4),f(POS+8),u(POS),u(POS+8),u(YAW))
local function twirl(dir,yb)   -- dir +1 = left (facing up), -1 = right
  NB(2,{['C Up']=true}); NB(40); NB(30,{},0,127); local v=0; local steps=0; local last=u(YAW+4); local TL={string.format('from %.6f state %d',f(YAW+4),u(STATE))}
  NORMF=true
  while u(YAW+4)~=yb and v<3000 do stk({},dir>0 and -127 or 127,127); v=v+1; if u(YAW+4)~=last then steps=steps+1; last=u(YAW+4); if steps<=14 then TL[#TL+1]=string.format('%.6f',f(YAW+4)) end end end
  NORMF=false; local ok=(u(YAW+4)==yb); if not ok then W('  twirl trace: %s',table.concat(TL,' ')) end; NB(10); NB(2,{['C Up']=true}); NB(80)
  for try=1,6 do if math.abs(f(0x280EB0)-f(POS))<1 and math.abs(f(0x280EB8)-f(POS+8))<1 then NB(2,{['C Up']=true}); NB(80) else break end end   -- still in first person: press C-Up again
  W('  twirl %s: %s after %d steps, facing %.6f bits %d (plan %d)',dir>0 and 'left' or 'right',ok and 'reached' or 'NOT REACHED',steps,f(YAW),u(YAW),yb); return ok end
local ROUTE={}; for tok in (os.getenv('C810_ROUTE') or ''):gmatch('%S+') do local t=tok:match('^tw([%+%-]%d+)$'); local x=tok:match('^x(%d+)$'); local c=tok:match('^cr(%a+)')
  if tok=='lb' or tok=='bg' then ROUTE[#ROUTE+1]={tok} elseif t then ROUTE[#ROUTE+1]={'tw',tonumber(t)} elseif x then ROUTE[#ROUTE+1]={'x',tonumber(x)} elseif c then ROUTE[#ROUTE+1]={'cr',c} end end
local PLAN={tonumber(os.getenv('C810_PX')),tonumber(os.getenv('C810_PZ')),tonumber(os.getenv('C810_PY'))}
local spack,sunpack=string.pack,string.unpack
local function f32(x) return (sunpack('<f',spack('<f',x))) end
local function bits(x) return (sunpack('<I4',spack('<f',x))) end
local function nrm(a) if a>=360 then a=f32(a-360) end; if a<0 then a=f32(a+360) end; return a end
local TWS=f32(90*f32(0.0333333351))
local function twy(y,t) local e=nrm(f32(y+180)); local d=t>0 and TWS or -TWS; for i=1,math.abs(t) do e=nrm(f32(e+d)) end; return nrm(f32(e+180)) end
local DIRS={D={0,-127},R={127,0},L={-127,0},U={0,127},DR={90,-90},DL={-90,-90},UR={90,90},UL={-90,90}}
local LAGF=false
local LAGCAM=os.getenv('C810_LAGCAM')=='1'   -- eggs out the whole time: the waits and the crouch turns run on lag frames too
local function crouch(d) local v=DIRS[d]; LAGF=LAGCAM; for i=1,30 do stk({Z=true}) end; for i=1,100 do stk({Z=true},v[1],v[2]) end; for i=1,10 do stk({Z=true}) end; NB(300)
  W('  crouch turn %s: facing %.6f bits %d, camera yaw %.6f bits %d',d,f(YAW),u(YAW),f(CAMY),u(CAMY)); LAGF=false end
local CPOS=0x280EB0
local function ST(label) W('STATE|%s|%.6f|%.6f|%.6f|%.6f|%d|%d|%d|%.6f|%d|%.6f|%.6f|%.6f',label,f(POS),f(POS+4),f(POS+8),f(YAW),u(POS),u(POS+8),u(YAW),f(CAMY),u(CAMY),f(CPOS),f(CPOS+4),f(CPOS+8)) end
event.onmemoryexecute(function() if LAGF then memory.writefloat(0x384480,f32(0.05),true,D); memory.write_u32_be(0x384484,3,D) elseif NORMF then memory.writefloat(0x384480,f32(0.0333333351),true,D); memory.write_u32_be(0x384484,2,D) end end,0x8033DD9C,'c810_canceldt')   -- NORMF: twirls on normal frames (the emulator's own lag is not the console's)
local function cancels(n) for c=1,n do LAGF=true; NB(20); NB(2,{B=true}); NB(6,{A=true}); NB(100); LAGF=LAGCAM; NB(200); LAGF=false; ST('punch cancel (lag)') end end
local function tw(t) local yb=bits(twy(f(YAW),t)); local dir=t>0 and 1 or -1; local ok=twirl(dir,yb)
  for try=1,3 do if u(YAW)==yb then break end; W('  twirl ended one step off (stick release timing in the script): stepping back'); dir=-dir; ok=twirl(dir,yb) end; return ok and u(YAW)==yb end
if os.getenv('C810_LINE') then local m=os.getenv('C810_LINE'); local eggs=os.getenv('C810_LINEEGGS')=='1'; ST('start')   -- 2026-11-27: two short barges from the start; m = norm / lag (every update forced) / emu (emulator's own timing)
  for b=1,2 do LAGF=(m=='lag'); NORMF=(m=='norm'); NB(60)
    if eggs then NB(10,{Z=true}); for i=1,12 do NB(3,{Z=true,['C Down']=true}); NB(2,{Z=true}) end; NB(15,{Z=true}) else NB(12,{Z=true}) end
    NB(6,{Z=true,B=true}); NB(500); LAGF=false; NORMF=false; NB(200); ST('short barge '..b) end
  W('DONE'); sf:close(); client.exit() end
W('state 18: camera yaw %.6f bits %d',f(CAMY),u(CAMY)); ST('start (state 18)'); if os.getenv('C810_SAVE18') then savestate.save(OUT..'c810-state18.State') end
for tok in (os.getenv('C810_PRE') or ''):gmatch('%S+') do local t=tok:match('^tw([%+%-]%d+)$'); local c=tok:match('^cr(%a+)')
  if t then tw(tonumber(t)); NB(200); ST('twirl '..t) elseif c then crouch(c); ST('crouch turn '..c) end end
if os.getenv('C810_MOVE1')~='none' then local FORCE=true; local DTA,DTV=0x384480,0x384484
  local h=event.onmemoryexecute(function() if FORCE then memory.writefloat(DTA,f32(0.05),true,D); memory.write_u32_be(DTV,3,D) end end,0x8033DD9C,'c810_punchdt')
  if os.getenv('C810_MOVE1')=='barge' then NB(20); NB(12,{Z=true}); NB(6,{Z=true,B=true}); NB(700) else NB(20); NB(2,{B=true}); NB(260) end; FORCE=false;   -- C810_MOVE1=barge: short beak barge, every update forced to 3 frames (2026-11-27)
  event.unregisterbyname('c810_punchdt'); NB(300)
  local ex,ez=tonumber(os.getenv('C810_SX')),tonumber(os.getenv('C810_SZ'))
  W('punch (every update forced to 3 frames) ends (%.6f, %.6f) bits %d %d facing bits %d; expected bits %d %d: %s',f(POS),f(POS+8),u(POS),u(POS+8),u(YAW),ex,ez,(u(POS)==ex and u(POS+8)==ez) and 'EXACT' or 'MISS') end
W('camera yaw at the punch end: %.6f bits %d',f(CAMY),u(CAMY)); ST('full punch (all lag)')

VD=os.getenv('C810_VID'); tf=assert(io.open(VD..'trace.csv','w')); FN=0; PFX='r'; CUR='0'; REC=true
local good=true
local function bargeop(long) LAGF=true; NB(20); NB(12,{Z=true}); NB(6,{Z=true,B=true}); if long then NB(450,{B=true}) end; NB(700); LAGF=false; NB(300) end
local function cancel1() LAGF=true; NB(20); NB(2,{B=true}); NB(6,{A=true}); NB(100); LAGF=LAGCAM; NB(60); LAGF=false; ST('punch cancel (lag)') end

if os.getenv('C810_PREBIT')=='1' then   -- 2026-11-27: the user's 12 pre-bit moves re-enacted with real inputs; after each move the listed position is written if the emulator ended elsewhere (logged as SNAP)
  local function snap(lab,x,z,yaw,y) local dx,dz=f(POS)-x,f(POS+8)-z; local d=math.sqrt(dx*dx+dz*dz); local xb,zb=bits(x),bits(z)
    local nat=(u(POS)==xb and u(POS+8)==zb); if not nat then REC=false; setxzb(xb,zb); if y then for _,pa in ipairs(PC) do memory.write_u32_be(pa+4,bits(y),D) end end; NB(40); REC=true end
    if yaw and u(YAW)~=bits(yaw) then W('  facing %.6f written as %.6f',f(YAW),yaw); memory.write_u32_be(YAW,bits(yaw),D); memory.write_u32_be(YAW+4,bits(yaw),D); NB(4) end
    W('PRE|%s|%s|off by %.3f|now (%.6f, %.6f, %.6f) facing %.6f',lab,nat and 'NATURAL' or 'SNAP',d,f(POS),f(POS+4),f(POS+8),f(YAW)) end
  local function setcam(deg) memory.write_u32_be(CAMY,bits(nrm(f32(deg))),D) end
  local function crouchTo(d,target) REC=false; local B=memorysavestate.savecorestate(); local c1=f(CAMY); crouch(d); local F1=f(YAW); memorysavestate.loadcorestate(B)
    setcam(c1+(target-F1)); NB(30); REC=true; crouch(d); W('  crouch %s aimed at %.6f: got %.6f (probe %.6f with camera %.6f)',d,target,f(YAW),F1,c1)
    if u(YAW)~=bits(target) then memory.write_u32_be(YAW,bits(target),D); memory.write_u32_be(YAW+4,bits(target),D); NB(4) end end
  local function punch() NORMF=true; NB(20); NB(2,{B=true}); NB(150); NORMF=false end
  local function sbarge(lag) LAGF=lag; NORMF=not lag; NB(20); NB(12,{Z=true}); NB(6,{Z=true,B=true}); NB(420); LAGF=false; NORMF=false; NB(60) end
  local function eggs9() NB(26,{Z=true}); for g=1,3 do for i=1,3 do NB(3,{Z=true,['C Down']=true}); NB(3,{Z=true}) end; NB(42,{Z=true}) end end
  CUR='p0'; NB(120)
  CUR='p1'; crouchTo('DR',181.034); punch(); snap('1 crouch DR punch',-263.516632,159.749755,181.034)
  CUR='p2'; crouchTo('D',129.861); punch(); snap('2 crouch D punch',-169.360183,81.131546,129.861)
  CUR='p3'; punch(); snap('3 punch',-75.203735,2.513311,129.861)
  CUR='p4'; sbarge(false); snap('4 short barge',101.194564,-144.774749,129.861)
  CUR='p5'; crouchTo('DL',84.843); sbarge(false); snap('5 crouch DL short barge',321.769317,-124.867935,84.843)
  CUR='p6'; tw(-11); NB(60); snap('6 twirl right',321.769317,-124.867935,51.843)
  CUR='p7'; punch(); snap('7 punch',418.224792,-49.082305,51.843)
  CUR='p8'; NORMF=true; NB(20); NB(10,{Z=true}); for i=1,3 do stk({Z=true,A=true},0,127) end; for i=1,40 do stk({['C Up']=(i%6<3)},0,127) end; NB(120); NORMF=false
  W('  after backflip: (%.6f, %.6f, %.6f) facing %.6f state %d',f(POS),f(POS+4),f(POS+8),f(YAW),u(STATE))
  for try=1,3 do if math.abs(f(CPOS)-f(POS))<1 and math.abs(f(CPOS+8)-f(POS+8))<1 then NB(2,{['C Up']=true}); NB(80) end end
  snap('8 backflip up',424.828125,149.620895,11.492950,235.0); REC=false; setcam(187.775985); NB(30); REC=true
  CUR='p9'; crouchTo('UR',322.776); tw(3); NB(60); snap('9 crouch UR twirl left',424.828125,149.620895,331.776)
  CUR='p10'; eggs9(); LAGF=true; NB(6,{Z=true,B=true}); NB(450,{B=true}); NB(400); LAGF=false; NB(200); snap('10 9-egg full barge',168.247192,627.661560,331.776)
  CUR='p11'; tw(-17); NB(60); snap('11 twirl to 280.776',168.247192,627.661560,280.776)
  CUR='p12'; eggs9(); LAGF=true; NB(6,{Z=true,B=true}); NB(700); LAGF=false; NB(200); snap('12 9-egg short barge',-63.055725,671.684387,280.776)
  REC=false; setcam(157.850982); NB(30); REC=true; CUR='0'
end
NB(90); local n=0
for _,o in ipairs(ROUTE) do
  if o[1]=='x' then for c=1,o[2] do n=n+1; CUR=tostring(n); cancel1() end
  else n=n+1; CUR=tostring(n)
    if o[1]=='lb' then bargeop(true); ST('long barge') elseif o[1]=='bg' then bargeop(false); ST('short barge') elseif o[1]=='tw' then if not tw(o[2]) then good=false; break end; NB(60); ST('twirl '..o[2]) else crouch(o[2]); ST('crouch turn '..o[2]) end end end
local EX=(good and u(POS)==PLAN[1] and u(POS+8)==PLAN[2] and u(YAW)==PLAN[3])
W('before the final cancel: (%.6f, %.6f) bits %d %d facing %.6f bits %d   plan: bits %d %d facing bits %d   %s',f(POS),f(POS+8),u(POS),u(POS+8),f(YAW),u(YAW),PLAN[1],PLAN[2],PLAN[3],EX and 'EXACT' or 'MISS')
tf:flush()
-- final cancel, same model as bk_c810_final.lua: every update 3 VI, one 2-VI update at pattern index k; A held from B on
local UPD,UB,KK,FIN=0,nil,-1,false; local DT2=f32(2/60.0)
event.onmemoryexecute(function() UPD=UPD+1 end,0x8033DD04,'c810v_upd')
event.onmemoryexecute(function() if FIN and UB and (UPD-UB)==KK then memory.writefloat(0x384480,DT2,true,D); memory.write_u32_be(0x384484,2,D) end end,0x8033DD9C,'c810v_dt')
local BASE=memorysavestate.savecorestate(); local FN0=FN; CUR='clip'
for _,k in ipairs({20,21,22,19,23,18,24}) do
  memorysavestate.loadcorestate(BASE); FN=FN0; PFX='k'..k; KK=k; UB=nil; FIN=true; LAGF=true
  NB(20); UB=UPD; NB(2,{B=true}); local below=0; local clip=false
  for v=1,260 do stk({A=true}); if f(POS+4)<-114.5 then below=below+1 else below=0 end; if below>=40 then clip=true; break end end
  FIN=false; LAGF=false; W('final cancel, 2-VI update at pattern index %d: %s  end (%.3f, %.3f, %.3f)',k,clip and 'CLIP' or 'no clip',f(POS),f(POS+4),f(POS+8)); tf:flush()
  if clip then NB(240); W('CLIPK %d',k); break end end
tf:close(); W('DONE'); sf:close(); client.exit()
