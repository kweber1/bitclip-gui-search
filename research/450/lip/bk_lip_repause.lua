-- Claude 2026-11-23: re-check. From the route's last pause (before Up+Z is held): unpause, float W frames, pause again, then the route's swim.
-- Does the landing follow the timer parity at the SECOND pause? Run on idle timings EXTRA 0..3. W=-1 = no re-pause (control).
-- Env: OUTD, P0, EXTRA, WLIST
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0')); local E=tonumber(os.getenv('EXTRA'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'repause.csv','w')); o:write('extra,W,gt_pause1,gt_pause2,x,y,z,state,gt_end\n')
local tr=assert(io.open(OUT..'trace.csv','w')); tr:write('W,i,gt,state,x,z\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  local L=movie.length(); local IN={} for i=0,L-1 do IN[i]=movie.getinput(i) end
  local fz=nil; for i=2190,L-1 do if IN[i]['P1 Z'] then fz=i; break end end
  while emu.framecount()<P0 do emu.frameadvance() end
  local S=memorysavestate.savecorestate(); movie.stop()
  local function feed(t) local q={} local an={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then if type(v)=='number' then an[k]=v else q[k]=v end end end
    joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  local NEU={['P1 X Axis']=0,['P1 Y Axis']=0}; local ST={['P1 X Axis']=0,['P1 Y Axis']=0,['P1 Start']=true}
  for w in os.getenv('WLIST'):gmatch('[^,]+') do local W=tonumber(w)
    memorysavestate.loadcorestate(S)
    for i=1,E do feed(IN[P0-1]) end
    for fr=P0,fz-1 do feed(IN[fr]) end
    local g1=u(0x275478); local g2=g1
    if W>=0 then local n=0
      local function T(t) feed(t); n=n+1; tr:write(string.format('%d,%d,%d,%X,%.4f,%.4f\n',W,n,u(0x275478),u(0x37DB34),f(0x37CF70),f(0x37CF78))) end
      T(ST); T(ST); for i=1,W do T(NEU) end; T(ST); T(ST); for i=1,40 do T(NEU) end
      g2=u(0x275478) end
    for fr=fz,L-1 do feed(IN[fr]) end
    for i=1,100 do feed(NEU) end
    o:write(string.format('%d,%d,%d,%d,%.6f,%.6f,%.6f,%X,%d\n',E,W,g1,g2,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),u(0x275478))); o:flush()
  end
  o:write('fz='..tostring(fz)..'\n')
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); tr:close(); client.exit()
