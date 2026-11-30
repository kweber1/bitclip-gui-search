-- Claude 2026-11-23: look for a pause-screen cue for the 134/143 lip spot. The spot follows the parity of the number of game updates
-- Banjo floats idle at the surface before the last pause (lipdelay3). Native movie to frame P0, then for each EXTRA (frames of extra idle):
-- feed extra copies + the movie's own inputs, screenshot every frame of SHOTS window, log gt, then finish and log the landing.
-- Env: OUTD, P0, EXTRAS, S1, S2 (movie input frames to shoot)
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0')); local S1=tonumber(os.getenv('S1')); local S2=tonumber(os.getenv('S2'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'cue.csv','w')); o:write('extra,fr,gt,x,y,z,state,shot\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  local L=movie.length(); local IN={} for i=0,L-1 do IN[i]=movie.getinput(i) end
  while emu.framecount()<P0 do emu.frameadvance() end
  local S=memorysavestate.savecorestate(); movie.stop()
  local function feed(t) local q={} local an={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then if type(v)=='number' then an[k]=v else q[k]=v end end end
    joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  local function log(e,fr,sh) o:write(string.format('%d,%d,%d,%.6f,%.6f,%.6f,%X,%s\n',e,fr,u(0x275478),f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),sh)); o:flush() end
  for e in os.getenv('EXTRAS'):gmatch('[^,]+') do e=tonumber(e)
    memorysavestate.loadcorestate(S)
    for i=1,e do feed(IN[P0-1]) end
    for fr=P0,L-1 do feed(IN[fr])
      if fr>=S1 and fr<=S2 then local sh=string.format('e%d-f%04d.png',e,fr); client.screenshot(OUT..sh); log(e,fr,sh) end end
    for i=1,100 do feed({['P1 X Axis']=0,['P1 Y Axis']=0}) end
    log(e,-1,'landing')
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
