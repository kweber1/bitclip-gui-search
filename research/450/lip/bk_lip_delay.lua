-- Claude 2026-11-23 v2: where in the 450ws route does one extra game update (2 frames) of waiting change the lip landing (134 -> 143)?
-- The movie plays natively; a core state is saved at each frame P in PLIST. Then for each P: load it, wait 2 extra frames
-- (copies of the previous input), then feed the rest of the movie's own inputs (read with movie.getinput) and log the landing.
-- The first P of the list is also run with no extra wait (control).
-- Env: OUTD, PLIST (ascending comma list), EXTRAS (optional comma list of extra wait frames; default 2 plus a control)
local OUT=os.getenv('OUTD')..'/'
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local PL={} for p in os.getenv('PLIST'):gmatch('[^,]+') do PL[#PL+1]=tonumber(p) end
local o=assert(io.open(OUT..'delay.csv','w')); o:write('P,extra,x,y,z,state,gt\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  local L=movie.length(); local IN={}
  for i=0,L-1 do IN[i]=movie.getinput(i) end
  local S={}
  for _,P in ipairs(PL) do while emu.framecount()<P do emu.frameadvance() end; S[P]=memorysavestate.savecorestate() end
  movie.stop()
  local function feed(t) local q={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then q[k]=v end end
    local an={} ; for k,v in pairs(q) do if type(v)=='number' then an[k]=v; q[k]=nil end end
    joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  local function run(P,extra)
    memorysavestate.loadcorestate(S[P])
    for i=1,extra do feed(IN[math.max(P-1,0)]) end
    for fr=P,L-1 do feed(IN[fr]) end
    for i=1,100 do feed({['P1 X Axis']=0,['P1 Y Axis']=0}) end
    o:write(string.format('%d,%d,%.6f,%.6f,%.6f,%X,%d\n',P,extra,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),u(0x275478))); o:flush()
  end
  local EX={} for e in (os.getenv('EXTRAS') or '2'):gmatch('[^,]+') do EX[#EX+1]=tonumber(e) end
  if not os.getenv('EXTRAS') then run(PL[1],0) end
  for _,P in ipairs(PL) do for _,e in ipairs(EX) do run(P,e) end end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
