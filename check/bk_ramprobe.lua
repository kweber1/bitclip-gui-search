-- bk_ramprobe.lua -- Claude 2026-11-25: play an input list from a savestate and save a slice of RDRAM on chosen frames (to find a value's address).
-- env: RP_STATE, RP_INPUTS, RP_OUT (prefix; files <prefix><frame>.bin), RP_FRAMES "a,b,c", RP_BASE (hex, RDRAM offset), RP_LEN (bytes)
local BN={A='A',B='B',Z='Z',Start='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right'}
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('RP_STATE'))
  local want={} for s in os.getenv('RP_FRAMES'):gmatch('[^,]+') do want[tonumber(s)]=true end
  local base=tonumber(os.getenv('RP_BASE'),16); local len=tonumber(os.getenv('RP_LEN')); local fr=0
  for line in io.lines(os.getenv('RP_INPUTS')) do local n,b,sx,sy=line:match('^(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
    if n then for i=1,tonumber(n) do local p={} for k in b:gmatch('[^+]+') do if BN[k] then p[BN[k]]=true end end
      joypad.set(p,1); joypad.setanalog({['X Axis']=tonumber(sx),['Y Axis']=tonumber(sy)},1); emu.frameadvance(); fr=fr+1
      if want[fr] then local t=memory.read_bytes_as_array(base,len,'RDRAM'); local h=io.open(os.getenv('RP_OUT')..fr..'.bin','wb'); local c={} for j=1,#t do c[j]=string.char(t[j]) end h:write(table.concat(c)); h:close() end end end end
end,debug.traceback)
local h=io.open(os.getenv('RP_OUT')..'done.txt','w'); h:write(ok and 'ok' or tostring(err)); h:close(); client.exit()
