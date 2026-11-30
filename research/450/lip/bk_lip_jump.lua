-- Claude 2026-11-23: does a jump (A) during the last surface swim make the lip spot the same on both timer parities?
-- Native movie to P0, then for each variant: wait EXTRA idle frames (0,1 -> 134 parity; 2,3 -> 143 parity), replay the movie's own inputs,
-- and add A for AD frames starting K frames after the swim hold starts (movie frame 2216). Logs the landing and state changes.
-- Env: OUTD, P0, EXTRA, VARS ("K:AD;K:AD;..." ; K=-1 = no jump)
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0')); local E=tonumber(os.getenv('EXTRA'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'jump.csv','w')); o:write('extra,K,AD,x,y,z,state,gt,states\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  local L=movie.length(); local IN={} for i=0,L-1 do IN[i]=movie.getinput(i) end
  while emu.framecount()<P0 do emu.frameadvance() end
  local S=memorysavestate.savecorestate(); movie.stop()
  local function feed(t,a) local q={} local an={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then if type(v)=='number' then an[k]=v else q[k]=v end end end
    if a then q['P1 A']=true end joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  for v in os.getenv('VARS'):gmatch('[^;]+') do local K,AD=v:match('(-?%d+):(%d+)'); K=tonumber(K); AD=tonumber(AD)
    memorysavestate.loadcorestate(S)
    for i=1,E do feed(IN[P0-1]) end
    local seq={} local last=-1
    for fr=P0,L-1 do local a=(K>=0 and fr>=2216+K and fr<2216+K+AD); feed(IN[fr],a)
      local s=u(0x37DB34); if s~=last then seq[#seq+1]=string.format('%X@%d',s,fr); last=s end end
    for i=1,100 do feed({['P1 X Axis']=0,['P1 Y Axis']=0}) end
    o:write(string.format('%d,%d,%d,%.6f,%.6f,%.6f,%X,%d,%s\n',E,K,AD,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),u(0x275478),table.concat(seq,' '))); o:flush()
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
