-- DIAGNOSTIC (position + Y-speed writes, like the user's ScriptHawk 810 test): Door of Grunty stairs/platform cracks, MAP_93, PAL.
-- For each body-clear crack from research/dog/seam-map-20261015 (census-dog-stairs.py): place at (x, floor+dY, z), vy 332, run 110 VI.
-- dY 128.00..140.00 step 0.05. Classify: CLIP (y < floor-150), POP (grounded near floor), HELD (5-hit updates while below floor).
local PTS={
{'E119',2008.177978515625,240.0,1122.845947265625},
{'E119',2010.7484130859375,240.0,1131.31884765625},
{'E119',2017.4984130859375,240.0,1153.56884765625},
{'E119',2027.92041015625,240.0,1187.9228515625},
{'E119',2034.67041015625,240.0,1210.1728515625},
{'E119',2041.42041015625,240.0,1232.4228515625},
{'E119',2048.17041015625,240.0,1254.6728515625},
{'E172',2714.593994140625,253.84469604492188,902.8635864257812},
{'E172',2741.317138671875,253.70904541015625,904.4913940429688},
{'E172',2775.467041015625,253.53570556640625,906.5715942382812},
{'E172',2798.06298828125,253.42100524902344,907.947998046875},
{'E172',2821.3876953125,253.30259704589844,909.3687744140625},
{'E172',2840.280029296875,253.20669555664062,910.5195922851562},
{'E125',2041.02294921875,300.0007629394531,1850.994140625},
{'E125',2065.785888671875,300.80999755859375,1844.6820068359375},
{'E125',2090.39599609375,301.6142578125,1838.4088134765625},
{'E125',2114.845458984375,302.4132385253906,1832.1766357421875},
{'E125',2139.325439453125,303.2132568359375,1825.9366455078125},
{'E125',2163.530029296875,304.0042419433594,1819.766845703125},
{'E091',1839.2244873046875,300.4905090332031,1133.9315185546875},
{'E091',1857.033447265625,301.1046142578125,1127.5858154296875},
{'E091',1874.911865234375,301.7210998535156,1121.21533203125},
{'E091',1892.520751953125,302.32830810546875,1114.94091796875},
{'E091',1910.7298583984375,302.9562072753906,1108.45263671875},
{'E091',1928.521240234375,303.5697021484375,1102.1131591796875}
}
local DIR0=(debug.getinfo(1,"S").source:match("^@(.*[/\\])") or "")
local OUT=DIR0.."..\\research\\810\\dog-ytest\\"
if movie.isloaded() then movie.stop() end
pcall(client.speedmode,6400); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,true)
local D='RDRAM'
local O=0x9D0; local stp=DIR0..'..\\research\\810\\loop\\CLIP134113122-before-final-cancel.State'
local DTO=0x9E0
local POS=0x37C5A0+O; local VEL=0x37C4B8+O; local STATE=0x37D164+O; local DTVI=0x384484+DTO
local FIVE=0x37C27C+O; local GND=0x37C279+O
local function u(a) return memory.read_u32_be(a,D) end
local function f(a) return memory.readfloat(a,true,D) end
local sm=io.open(OUT..'summary.csv','w'); sm:write('edge,x,floor,z,dY,result,held_updates,max_held_run,min_y,end_y,clip_vi,clip_dtvi,first_hold_y\n')
local nt=io.open(OUT..'notes.txt','w')
savestate.load(stp); for i=1,10 do joypad.set({},1); emu.frameadvance() end
local BASE=memorysavestate.savecorestate()
local counts={}
for _,p in ipairs(PTS) do
 local e,x,fy,z=p[1],p[2],p[3],p[4]; local c={clip=0,pop=0,held=0,other=0}
 for k=0,240 do local dY=128+0.05*k; local Y=fy+dY
  memorysavestate.loadcorestate(BASE)
  for _,a in ipairs({POS,POS+0x10,POS-0x378,POS-0x388}) do memory.writefloat(a,x,true,D); memory.writefloat(a+4,Y,true,D); memory.writefloat(a+8,z,true,D) end
  memory.writefloat(VEL+4,332.0,true,D)
  local held,run,maxrun,miny,res,cvi,cdt,fh=0,0,0,1e9,'other',-1,-1,''
  for v=1,110 do joypad.set({},1); emu.frameadvance()
   local y=f(POS+4); if y<miny then miny=y end
   if memory.read_u8(FIVE,D)~=0 and y<fy then held=held+1; run=run+1; if fh=='' then fh=string.format('%.3f',y) end else run=0 end
   if run>maxrun then maxrun=run end
   if y<fy-150 then res='CLIP'; cvi=v; cdt=u(DTVI); break end
  end
  local ey=f(POS+4)
  if res~='CLIP' then if math.abs(ey-fy)<2 and memory.read_u8(GND,D)~=0 then res=(held>0) and 'POP_after_hold' or 'POP' end end
  if res=='CLIP' then c.clip=c.clip+1 elseif res:sub(1,3)=='POP' then c.pop=c.pop+1 else c.other=c.other+1 end
  if held>0 then c.held=c.held+1 end
  sm:write(string.format('%s,%.6f,%.3f,%.6f,%.2f,%s,%d,%d,%.3f,%.3f,%d,%d,%s\n',e,x,fy,z,dY,res,held,maxrun,miny,ey,cvi,cdt,fh))
 end
 nt:write(string.format('%s (%.4f, %.1f, %.4f): clip %d, held(any) %d, pop %d, other %d of 241\n',e,x,fy,z,c.clip,c.held,c.pop,c.other)); nt:flush(); sm:flush()
end
nt:write('DONE\n'); nt:close(); sm:close(); client.exit()
