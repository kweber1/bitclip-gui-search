-- Claude 2026-11-24: search for a last-swim variant that lands on the SAME spot on both timer parities.
-- Native movie to P0, EXTRA idle frames (0 = 134 timing, 2 = 143 timing), movie inputs to frame 2215 (unpause into the swim),
-- then own inputs: Up+Z for 450 frames with one change, then neutral 120 frames; log the rest position.
-- VARS "T:a:b;..."  J:K:AD = A for AD frames at K | R:K:D = neutral for D frames at K | S:sx:sy = stick for the whole swim
--                   N:K:0 = no Z from K on | B:0:0 = baseline
local OUT=os.getenv('OUTD')..'/'; local P0=tonumber(os.getenv('P0')); local E=tonumber(os.getenv('EXTRA'))
local D='RDRAM'; local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local o=assert(io.open(OUT..'force.csv','w')); o:write('extra,var,x,y,z,state,states\n')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  local IN={} for i=0,2220 do IN[i]=movie.getinput(i) end
  while emu.framecount()<P0 do emu.frameadvance() end
  local S=memorysavestate.savecorestate(); movie.stop()
  local function feed(t) local q={} local an={} for k,v in pairs(t) do if k~='Reset' and k~='Power' then if type(v)=='number' then an[k]=v else q[k]=v end end end
    joypad.set(q); joypad.setanalog(an); emu.frameadvance() end
  for v in os.getenv('VARS'):gmatch('[^;]+') do local T,a,b=v:match('(%a):(-?%d+):(-?%d+)'); a=tonumber(a); b=tonumber(b)
    memorysavestate.loadcorestate(S)
    for i=1,E do feed(IN[P0-1]) end
    for fr=P0,2215 do feed(IN[fr]) end
    local seq={} local last=-1
    for i=0,569 do
      local t={['P1 X Axis']=0,['P1 Y Axis']=127,['P1 Z']=true}
      if T=='S' then t['P1 X Axis']=a; t['P1 Y Axis']=b end
      if T=='J' and i>=a and i<a+b then t['P1 A']=true end
      if T=='R' and i>=a and i<a+b then t={['P1 X Axis']=0,['P1 Y Axis']=0} end
      if T=='N' and i>=a then t['P1 Z']=nil end
      if i>=450 then t={['P1 X Axis']=0,['P1 Y Axis']=0} end
      feed(t); local s=u(0x37DB34); if s~=last then seq[#seq+1]=string.format('%X@%d',s,i); last=s end
    end
    o:write(string.format('%d,%s,%.6f,%.6f,%.6f,%X,%s\n',E,v,f(0x37CF70),f(0x37CF74),f(0x37CF78),u(0x37DB34),table.concat(seq,' '))); o:flush()
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
