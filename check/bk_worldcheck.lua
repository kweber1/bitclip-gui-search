-- bk_worldcheck.lua -- Claude 2026-11-24: play a cross-room route (worldpath.js) in BizHawk and log what the game does.
-- env: WC_STATE (start savestate), WC_LEGS "inputs1.txt;inputs2.txt;..." (one input list per room), WC_MAPS "105;2;..." (room of each leg),
--      WC_OUT (csv), WC_VER, WC_ADDR. After every leg but the last it waits (no input) for the next room, with the same rule as
--      state\bk_mkstate.lua (standing still 90 frames, then 120 more), and logs where Banjo stands.
local D='RDRAM'
local function u32(a) return memory.read_u32_be(a,D) end local function f(a) return memory.readfloat(a,true,D) end
local OUT=os.getenv('WC_OUT'); local o=assert(io.open(OUT,'w')); o:write('what,leg,frame,map,x,y,z,yaw,cam,state\n')
local BN={A='A',B='B',Z='Z',Start='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right'}
local ok,err=xpcall(function()
  local A=dofile(os.getenv('WC_ADDR'))(os.getenv('WC_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('WC_STATE'))
  local function log(w,l) o:write(string.format('%s,%d,%d,%d,%.6f,%.6f,%.6f,%.4f,%.4f,%X\n',w,l,emu.framecount(),u32(A.map32),f(A.pos),f(A.pos+4),f(A.pos+8),f(A.yaw),f(A.vpyaw),u32(A.state))); o:flush() end
  local function fr(btn,sx,sy) local p={} for b in btn:gmatch('[^+]+') do if BN[b] then p[BN[b]]=true end end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
  local legs={} for s in os.getenv('WC_LEGS'):gmatch('[^;]+') do legs[#legs+1]=s end
  local maps={} for s in os.getenv('WC_MAPS'):gmatch('[^;]+') do maps[#maps+1]=tonumber(s) end
  log('start',0)
  for li,file in ipairs(legs) do
    local last=(li==#legs); local changed=false
    for line in io.lines(file) do local n,b,sx,sy=line:match('^(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
      if n and not (changed) then for i=1,tonumber(n) do fr(b,tonumber(sx),tonumber(sy)); if not last and u32(A.map32)~=maps[li] then changed=true; break end end end end
    log(last and 'end' or 'legdone',li)
    if not last then
      local n,still,lx,lz=0,0,nil,nil; local want=maps[li+1]
      while n<4000 do fr('-',0,0); n=n+1; local x,z=u32(A.pos),u32(A.pos+8)
        if u32(A.map32)==want and u32(A.state)==1 and x==lx and z==lz then still=still+1 else still=0 end; lx,lz=x,z; if still>=210 then break end end
      log(u32(A.map32)==want and 'arrived' or 'NOROOM',li+1)
    end
  end
end,debug.traceback)
o:write(ok and 'done\n' or ('ERROR '..tostring(err)..'\n')); o:close(); client.exit()
