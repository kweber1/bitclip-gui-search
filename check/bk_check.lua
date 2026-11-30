-- bk_check.lua -- Claude 2026-11-19/20: generic trace for the simulator checker (PAL and US 1.0; addresses in ..\addr.lua).
-- Loads a savestate, plays an input list, writes one row per frame with what the game read and where Banjo is.
-- env: CK_STATE (savestate), CK_INPUTS (text file: "<frames> <buttons or -> <stick x> <stick y>" per line, buttons joined by +,
--      names A B Z Start L R Cu Cd Cl Cr), CK_OUT (csv to write), CK_VER (PAL | NTSC), CK_ADDR (path of addr.lua).
-- A movie the emulator was started with is stopped before the load. No extra frame after the load. Closes the emulator at the end.
local D='RDRAM'
local function u8(a) return memory.read_u8(a,D) end local function u16(a) return memory.read_u16_be(a,D) end local function u32(a) return memory.read_u32_be(a,D) end
local function s8(a) local v=u8(a); if v>127 then v=v-256 end return v end
local BN={A='A',B='B',Z='Z',Start='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right'}
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  local A=dofile(os.getenv('CK_ADDR'))(os.getenv('CK_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  local segs={}
  for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
    if n then local t={}; if b~='-' then for k in b:gmatch('[^+]+') do t[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),t,tonumber(sx),tonumber(sy)} end end
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w'))
  o:write('frame,upd,gt,dtvi,gbtn,gsx,gsy,x,y,z,vx,vy,vz,yaw,yawI,state,inwater,grounded,cam,vpyaw,map,trX,trY,trmode,camstate,yawU,yawB0,yawB1,map32,abil,camblk,wasw,trk,baf\n')
  -- the whole camera block (0x2D4 bytes) on every row: the simulator's camera starts from the first, the rest show when the game changes camera node or mode
  local function camhex() local t={} for i=0,0x2D0,4 do t[#t+1]=string.format('%08x',u32(A.camblk+i)) end return table.concat(t) end
  -- the floor tracker block (0x60 bytes) on the first row: the simulator starts from the game's own tracker instead of guessing it
  local function trkhex(tp) local t={} for i=0,0x5C,4 do t[#t+1]=string.format('%08x',u32(tp+i)) end return table.concat(t) end
  local function row(fr) local tp=u32(A.trk)-0x80000000; local okp=tp>0 and tp<0x7FFF00
    o:write(string.format('%d,%d,%d,%d,%04X,%d,%d,%08X,%08X,%08X,%08X,%08X,%08X,%08X,%08X,%X,%d,%d,%08X,%08X,%X,%08X,%08X,%d,%X,%08X,%08X,%08X,%X,%X,%s,%d,%s,%08X\n',fr,u32(A.upd),u32(A.gt),u32(A.dtvi),u16(A.pad),s8(A.pad+2),s8(A.pad+3),
      u32(A.pos),u32(A.pos+4),u32(A.pos+8),u32(A.vel),u32(A.vel+4),u32(A.vel+8),u32(A.yaw),u32(A.yawI),u32(A.state),u8(A.inwater),u8(A.grounded),u32(A.cam),u32(A.vpyaw),u32(A.map32),
      okp and u32(tp+0x40) or 0,okp and u32(tp+0x44) or 0,okp and u8(tp+0x5E) or 0,u8(A.camstate),u32(A.yawU),u32(A.yawB0),u32(A.yawB1),u32(A.map32),u32(A.abil),camhex(),u8(A.inwater+1),(fr==0 and okp) and trkhex(tp) or '',u32(A.baf))) end
  row(0); local fr=0
  for _,s in ipairs(segs) do for i=1,s[1] do joypad.set(s[2],1); joypad.setanalog({['X Axis']=s[3],['Y Axis']=s[4]},1); emu.frameadvance(); fr=fr+1; row(fr) end end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
