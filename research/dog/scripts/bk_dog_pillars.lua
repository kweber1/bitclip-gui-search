-- DIAGNOSTIC (position + Y-speed writes, like the user's ScriptHawk 810 test): Door of Grunty stairs/platform cracks, MAP_93, PAL.
-- For each body-clear crack from research/dog/seam-map-20261015 (census-dog-stairs.py): place at (x, floor+dY, z), vy 332, run 110 VI.
-- dY 128.00..140.00 step 0.05. Classify: CLIP (y < floor-150), POP (grounded near floor), HELD (5-hit updates while below floor).
local PTS={
{'E125',2041.02294921875,300.0007629394531,1850.994140625},
{'E125',2055.925048828125,300.4877624511719,1847.195556640625},
{'E125',2070.666748046875,300.9695129394531,1843.4378662109375},
{'E125',2085.262939453125,301.4465026855469,1839.71728515625},
{'E125',2100.203369140625,301.93475341796875,1835.908935546875},
{'E125',2114.845458984375,302.4132385253906,1832.1766357421875},
{'E125',2129.51806640625,302.89276123046875,1828.4365234375},
{'E125',2144.14501953125,303.3707580566406,1824.7081298828125},
{'E125',2158.565185546875,303.8420104980469,1821.0323486328125},
{'E125',2173.230224609375,304.3212585449219,1817.294189453125},
{'E091',1839.2244873046875,300.4905090332031,1133.9315185546875},
{'E091',1849.681884765625,300.8511047363281,1130.205322265625},
{'E091',1860.7569580078125,301.2330017089844,1126.259033203125},
{'E091',1871.3448486328125,301.5981140136719,1122.486328125},
{'E091',1882.0458984375,301.96710205078125,1118.67333984375},
{'E091',1892.4771728515625,302.3268127441406,1114.9564208984375},
{'E091',1903.5087890625,302.70721435546875,1111.025634765625},
{'E091',1914.122802734375,303.0732116699219,1107.24365234375},
{'E091',1924.6845703125,303.4374084472656,1103.480224609375},
{'E091',1935.342041015625,303.8049011230469,1099.6827392578125}
}
local DIR0=(debug.getinfo(1,"S").source:match("^@(.*[/\\])") or "")
local OUT=DIR0.."..\\research\\810\\dog-pillars\\"
if movie.isloaded() then movie.stop() end
pcall(client.speedmode,6400); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,true)
local D='RDRAM'
local O=0x9D0; local stp=DIR0..'..\\research\\810\\loop\\CLIP134113122-before-final-cancel.State'
local DTO=0x9E0
local POS=0x37C5A0+O; local VEL=0x37C4B8+O; local STATE=0x37D164+O; local DTVI=0x384484+DTO
local FIVE=0x37C27C+O; local GND=0x37C279+O
local function u(a) return memory.read_u32_be(a,D) end
local function f(a) return memory.readfloat(a,true,D) end
local sm=io.open(OUT..'summary.csv','w'); sm:write('edge,x,floor,z,dY,result,held_updates,max_held_run,min_y,end_y,clip_vi,clip_dtvi,first_hold_y,start_push\n')
local nt=io.open(OUT..'notes.txt','w')
savestate.load(stp); for i=1,10 do joypad.set({},1); emu.frameadvance() end
local BASE=memorysavestate.savecorestate()
local counts={}
for _,p in ipairs(PTS) do
 local e,x,fy,z=p[1],p[2],p[3],p[4]; local c={clip=0,pop=0,held=0,other=0}
 for k=0,48 do local dY=128+0.25*k; local Y=fy+dY
  memorysavestate.loadcorestate(BASE)
  for _,a in ipairs({POS,POS+0x10,POS-0x378,POS-0x388}) do memory.writefloat(a,x,true,D); memory.writefloat(a+4,Y,true,D); memory.writefloat(a+8,z,true,D) end
  memory.writefloat(VEL+4,332.0,true,D)
  local held,run,maxrun,miny,res,cvi,cdt,fh=0,0,0,1e9,'other',-1,-1,''; local push=0; local gr=0
  for v=1,110 do joypad.set({},1); emu.frameadvance()
   local y=f(POS+4); if y<miny then miny=y end
   local dd=math.sqrt((f(POS)-x)^2+(f(POS+8)-z)^2); if dd>push then push=dd end
   if memory.read_u8(GND,D)~=0 and math.abs(y-fy)<3 then gr=gr+1 else gr=0 end
   if gr>=6 then break end
   if memory.read_u8(FIVE,D)~=0 and y<fy then held=held+1; run=run+1; if fh=='' then fh=string.format('%.3f',y) end else run=0 end
   if run>maxrun then maxrun=run end
   if y<fy-150 then res='CLIP'; cvi=v; cdt=u(DTVI); break end
  end
  local ey=f(POS+4)
  if res~='CLIP' then if math.abs(ey-fy)<2 and memory.read_u8(GND,D)~=0 then res=(held>0) and 'POP_after_hold' or 'POP' end end
  if res=='CLIP' then c.clip=c.clip+1 elseif res:sub(1,3)=='POP' then c.pop=c.pop+1 else c.other=c.other+1 end
  if held>0 then c.held=c.held+1 end
  sm:write(string.format('%s,%.6f,%.3f,%.6f,%.2f,%s,%d,%d,%.3f,%.3f,%d,%d,%s,%.2f\n',e,x,fy,z,dY,res,held,maxrun,miny,ey,cvi,cdt,fh,push))
 end
 nt:write(string.format('%s (%.4f, %.1f, %.4f): clip %d, held(any) %d, pop %d, other %d of 49\n',e,x,fy,z,c.clip,c.held,c.pop,c.other)); nt:flush(); sm:flush()
end
nt:write('DONE\n'); nt:close(); sm:close(); client.exit()
