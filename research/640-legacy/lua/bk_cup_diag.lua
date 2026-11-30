-- Claude 2026-11-22: why a C-Up dive variant does not dive in BizHawk: play bk_cup_twdump.lua's inputs for one variant from a move state
-- and log every frame (phase, buttons, state, position, facing, camera, timers). Env: OUTF START WAIT1 TWF SK CAM P
local OUTF=os.getenv('OUTF'); local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local o=assert(io.open(OUTF,'w')); o:write('n,phase,sx,sy,keys,state,x,y,z,facing,cam,gt,upd\n'); local n=0; local PH=''
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance(); n=n+1
  o:write(string.format('%d,%s,%d,%d,%s,%X,%.3f,%.3f,%.3f,%.3f,%.3f,%d,%d\n',n,PH,sx,sy,table.concat(keys or {},'+'),u(0x37DB34),f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),f(0x280CE4),u(0x275478),u(0x37F2B8))) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('START'))
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  PH='trot entry'; for i=1,21 do step(0,0,{'Z'}) end; for i=1,5 do step(0,0,{'Z','C Left'}) end; for i=1,53 do step(0,0,{'Z'}) end
  if os.getenv('WAIT1')=='1' then step(0,0,{'Z'}) end
  local F=tonumber(os.getenv('TWF')); local P=tonumber(os.getenv('P') or '10')
  PH='cup in'; step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); PH='fp wait'; for i=1,60 do step(0,0,{'Z'}) end
  PH='twirl'; for i=1,F-1 do step(-128,0,{'Z'}) end; step(-128,0,{'Z','Start'}); PH='twirl pause'; for i=1,40 do step(0,0,{'Z'}) end; PH='unpause'; for i=1,6 do step(0,0,{'Z','Start'}) end; PH='wait64'; for i=1,64 do step(0,0,{'Z'}) end
  PH='cup out'; step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); PH='trot wait'; for i=1,266 do step(0,0,{'Z'}) end
  local CAM=os.getenv('CAM') or ''
  if CAM~='' then for kk,nn in CAM:gmatch('([^:;]+):(%d+)') do for k=1,tonumber(nn) do PH='cam'; for i=1,3 do step(0,0,{'Z',kk}) end; for i=1,20 do step(0,0,{'Z'}) end end; for i=1,60 do step(0,0,{'Z'}) end end
    PH='cam settle'; for i=1,340 do step(0,0,{'Z'}) end end
  PH='cup back in'; step(0,0,{'Z','C Up'}); step(0,0,{'Z','C Up'}); PH='fp'; step(0,0,{'Z'}); PH='down+z'; for i=1,120 do step(0,-128,{'Z'}) end
  PH='dive cup'; step(0,-128,{'Z','C Up'}); step(0,-128,{'Z','C Up'}); PH='walk'; for i=3,P-1 do step(0,-128,{'Z'}) end
  PH='dive pause'; for i=1,6 do step(0,-128,{'Z','Start'}) end; PH='dive pause hold'; for i=1,40 do step(0,127,{}) end; PH='dive unpause'; for i=1,6 do step(0,127,{'Start'}) end
  PH='swim'; for i=1,(tonumber(os.getenv('SWIM') or '200')) do step(0,127,{'R'}) end
end,debug.traceback)
if not ok then o:write('ERROR '..tostring(err)..'\n') end; o:close(); client.exit()
