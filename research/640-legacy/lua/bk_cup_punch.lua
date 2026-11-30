-- Claude 2026-11-19: punch (B) on the red-eye ledge before the trot / camera / dive, to shift the start position a little.
-- Start: PUNCH_START (preledge.State: standing on the lip). No-lag patch on during the punch (as in bk_cup_twdump.lua), taken off again
-- before each save so the dump script can load the state and patch it itself.
-- PUNCH_B=0: no punch (just stand); PUNCH_TROT=1: after the punch do the Talon Trot entry (Z 21, Z+C-Left 5, Z 53) and wait with Z held.
-- For n = 1..PUNCH_N: press B PUNCH_B frames, then wait until x, y, z, facing and the move state have not changed for 120 frames in a row;
-- save PUNCH_OUT/punch<n>.State and log every frame to PUNCH_OUT/trace.csv, the rest positions to PUNCH_OUT/punch.txt.
local OUT=os.getenv('PUNCH_OUT'); local TROT=os.getenv('PUNCH_TROT')=='1'; local MAXF=tonumber(os.getenv('PUNCH_MAXF') or '1500'); local N=tonumber(os.getenv('PUNCH_N') or '3'); local NB=tonumber(os.getenv('PUNCH_B') or '3')
local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function step(keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=0,['Y Axis']=0},1); emu.frameadvance() end
local function key() return string.format('%08X %08X %08X %08X %X',u(0x37CF70),u(0x37CF74),u(0x37CF78),u(0x37D060),u(0x37DB34)) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; savestate.load(os.getenv('PUNCH_START'))
  local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
  local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
  local function patch(on) if on then w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0); w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0)
    else w32(0x8033E154,o1); w32(0x8033E158,o2) end end
  local tr=assert(io.open(OUT..'trace.csv','w')); tr:write('punch,frame,x,y,z,yaw,state,vy\n'); local h=assert(io.open(OUT..'punch.txt','w'))
  h:write(string.format('start: x %.6f y %.6f z %.6f yaw %.4f state %X  bits %s\n',f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),u(0x37DB34),key()))
  patch(true)
  for n=1,N do
    local fr=0; local function log() fr=fr+1; tr:write(string.format('%d,%d,%.6f,%.6f,%.6f,%.4f,%X,%.2f\n',n,fr,f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),u(0x37DB34),f(0x37CE8C))) end
    for i=1,NB do step({'B'}); log() end
    if TROT then for i=1,21 do step({'Z'}); log() end; for i=1,5 do step({'Z','C Left'}); log() end; for i=1,53 do step({'Z'}); log() end end
    local last=key(); local same=0; local moved=0; local states={}
    while same<120 and fr<MAXF do step(TROT and {'Z'} or {}); log(); local k=key(); states[u(0x37DB34)]=true; if k==last then same=same+1 else same=0; last=k; moved=fr end end
    local sl='' for s,_ in pairs(states) do sl=sl..string.format('%X ',s) end
    h:write(string.format('punch %d: x %.6f y %.6f z %.6f yaw %.4f state %X  last change on frame %d (waited to %d)  states seen %s bits %s\n',n,f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),u(0x37DB34),moved,fr,sl,key())); h:flush()
    patch(false); savestate.save(OUT..'punch'..n..'.State'); patch(true)
  end
  tr:close(); h:close()
end,debug.traceback)
local h=io.open(OUT..'done.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close()
client.exit()
