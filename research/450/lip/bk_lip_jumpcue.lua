-- Claude 2026-11-23: jump straight up (A held AH frames, stick neutral) from the idle float at movie frame JF, on one idle timing (EXTRA).
-- Part 1 (SHOTS=1): screenshot + log every frame of the jump. Part 2: for each offset in OFFS, pause on that jump frame
-- (the route's own inputs from movie frame 2199: Start, Up+Z held in the pause, unpause, swim) and log the landing.
-- Env: OUTD, P0, EXTRA, JF, AH, JN (frames to log), SHOTS, OFFS
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0')); local E=tonumber(os.getenv('EXTRA')); local JF=tonumber(os.getenv('JF'))
local AH=tonumber(os.getenv('AH')); local JN=tonumber(os.getenv('JN'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'jumpcue.csv','w'))
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  local L=movie.length(); local IN={} for i=0,L-1 do IN[i]=movie.getinput(i) end
  while emu.framecount()<P0 do emu.frameadvance() end
  local S=memorysavestate.savecorestate(); movie.stop()
  local function feed(t,a) local q={} local an={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then if type(v)=='number' then an[k]=v else q[k]=v end end end
    if a then q['P1 A']=true end joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  local NEU={['P1 X Axis']=0,['P1 Y Axis']=0}
  local function pre() memorysavestate.loadcorestate(S); for i=1,E do feed(IN[P0-1]) end; for fr=P0,JF-1 do feed(IN[fr]) end end
  if os.getenv('SHOTS')=='1' then
    o:write('part,extra,t,x,y,z,state,gt,shot\n'); pre()
    for t=0,JN-1 do feed(NEU,t<AH); local sh=string.format('e%d-t%03d.png',E,t); client.screenshot(OUT..sh)
      o:write(string.format('shot,%d,%d,%.6f,%.6f,%.6f,%X,%d,%s\n',E,t,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),u(0x275478),sh)); o:flush() end
  end
  o:write('part,extra,off,x,y,z,state,gt,states\n')
  for off in os.getenv('OFFS'):gmatch('[^,]+') do off=tonumber(off)
    pre(); for t=0,off-1 do feed(NEU,t<AH) end
    local seq={} local last=-1
    for fr=2199,L-1 do feed(IN[fr]); local s=u(0x37DB34); if s~=last then seq[#seq+1]=string.format('%X@%d',s,fr); last=s end end
    for i=1,100 do feed(NEU) end
    o:write(string.format('land,%d,%d,%.6f,%.6f,%.6f,%X,%d,%s\n',E,off,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),u(0x275478),table.concat(seq,' '))); o:flush()
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
