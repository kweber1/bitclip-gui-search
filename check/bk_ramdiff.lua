-- bk_ramdiff.lua -- Claude 2026-11-30: from a savestate (no input), write the RDRAM range CK_LO..CK_HI as hex at frames CK_F1 and CK_F2
local D='RDRAM'
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local lo=tonumber(os.getenv('CK_LO')); local hi=tonumber(os.getenv('CK_HI')); local f1=tonumber(os.getenv('CK_F1')); local f2=tonumber(os.getenv('CK_F2'))
  local o=assert(io.open(OUT,'w'))
  for fr=1,f2 do emu.frameadvance(); if fr==f1 or fr==f2 then local t={}; for a=lo,hi-1,4 do t[#t+1]=string.format('%08x',memory.read_u32_be(a,D)) end; o:write(fr..' '..table.concat(t,'')..'\n') end end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
