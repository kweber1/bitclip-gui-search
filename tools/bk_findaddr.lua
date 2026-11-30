-- bk_findaddr.lua -- Claude 2026-11-20: find the game timer and the latched pad in RAM for a version whose table is not known yet.
-- env FA_STATE (savestate in normal gameplay), FA_GS (game state struct, RDRAM offset, e.g. 0x37E8E0 for US 1.0), FA_OUT (text file).
local D='RDRAM'; local function u32(a) return memory.read_u32_be(a,D) end local function u16(a) return memory.read_u16_be(a,D) end local function u8(a) return memory.read_u8(a,D) end
local OUT=os.getenv('FA_OUT'); local out={}
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('FA_STATE')); for i=1,10 do emu.frameadvance() end
  local GS=tonumber(os.getenv('FA_GS')); out[#out+1]=string.format('mode %d map 0x%X', u32(GS+4), u8(GS+0x15))
  local function run(n) local c,last=0,u32(GS+8); for i=1,n do emu.frameadvance(); local v=u32(GS+8); if v~=last then c=c+1; last=v end end return c end
  local v0={} for a=0x260000,0x2A0000-4,4 do v0[a]=u32(a) end
  local n1=run(40); local cand={} for a=0x260000,0x2A0000-4,4 do local v=u32(a); if v-v0[a]==n1 and v0[a]<100000000 then cand[#cand+1]=a end end
  local v1={} for _,a in ipairs(cand) do v1[a]=u32(a) end; local n2=run(31); local keep={} for _,a in ipairs(cand) do if u32(a)-v1[a]==n2 then keep[#keep+1]=string.format('0x%X=%d',a,u32(a)) end end
  out[#out+1]=string.format('updates %d then %d; counters that follow them: %s', n1, n2, table.concat(keep,' '))
  for i=1,8 do joypad.set({A=true},1); joypad.setanalog({['X Axis']=50,['Y Axis']=-30},1); emu.frameadvance() end
  local pads={} for a=0x270000,0x2A0000-4,2 do if u16(a)==0x8000 and u8(a+2)==50 and u8(a+3)==226 then pads[#pads+1]=string.format('0x%X',a) end end
  out[#out+1]='pad (A, stick 50 -30) at: '..table.concat(pads,' ')
  out[#out+1]=string.format('dt VI PAL-0x9E0 guess 0x384484 = %d; pos %.3f %.3f %.3f', u32(0x384484), memory.readfloat(0x37C5A0,true,D), memory.readfloat(0x37C5A4,true,D), memory.readfloat(0x37C5A8,true,D))
end,debug.traceback)
local h=io.open(OUT,'w'); h:write(table.concat(out,'\n')..'\n'..(ok and 'ok' or ('ERROR '..tostring(err)))..'\n'); h:close(); client.exit()
