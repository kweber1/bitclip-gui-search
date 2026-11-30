-- bk_ntsc_probe.lua -- Claude 2026-11-20: check the US 1.0 address guesses on a real savestate (quick; no scans).
local D='RDRAM'; local function u32(a) return memory.read_u32_be(a,D) end local function u16(a) return memory.read_u16_be(a,D) end local function u8(a) return memory.read_u8(a,D) end local function f(a) return memory.readfloat(a,true,D) end
local OUT=os.getenv('FA_OUT'); local out={}
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,30 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv("FA_STATE")); for i=1,4 do emu.frameadvance() end
  local GS=0x37E8E0; out[#out+1]=string.format('mode %d map 0x%X pos %.4f %.4f %.4f yaw %.4f yawI %.4f state %X abil %X camyaw %.4f', u32(GS+4), u8(GS+0x15), f(0x37C5A0), f(0x37C5A4), f(0x37C5A8), f(0x37C690), f(0x37C694), u32(0x37D164), u32(0x37C3A0), f(0x280EC4))
  local C={0x275658,0x275478,0x275668,0x275648,0x2757C8}; local v0={} for _,a in ipairs(C) do v0[a]=u32(a) end
  local c,last=0,u32(GS+8); for i=1,40 do emu.frameadvance(); local v=u32(GS+8); if v~=last then c=c+1; last=v end end
  local t={} for _,a in ipairs(C) do t[#t+1]=string.format('0x%X %+d', a, u32(a)-v0[a]) end; out[#out+1]='updates '..c..'; timer guesses moved: '..table.concat(t,', ')..string.format('; dtvi 0x384484=%d 0x384E64-0x9D0=%d', u32(0x384484), u32(0x384494))
  out[#out+1]=string.format('tracker ptr %X inwater %d grounded %d cam(0x37D96C) %.4f camstate %X yawU %.3f yawB %.3f %.3f map32(-0x9D0)=%X map32(-0x9E0)=%X', u32(0x37C200), u8(0x37BF61), u8(0x37BF60), f(0x37D96C), u8(0x37D9F4), f(0x37C69C), f(0x37C6A0), f(0x37C6A4), u32(0x3835E4), u32(0x3835D4))
  for i=1,6 do joypad.set({A=true},1); joypad.setanalog({['X Axis']=50,['Y Axis']=-30},1); emu.frameadvance() end
  out[#out+1]=string.format('pad 0x285914: %04X %d %d', u16(0x285914), u8(0x285916), u8(0x285917))
end,debug.traceback)
local h=io.open(OUT,'w'); h:write(table.concat(out,'\n')..'\n'..(ok and 'ok' or ('ERROR '..tostring(err)))..'\n'); h:close(); client.exit()
