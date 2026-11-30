-- Claude 2026-11-10: C-Up dive with the pause as the direction switch (no lag patch). From the user's BK2 at frame 3742 (first person, Down+Z):
-- C-Up+Z+Down 2 frames, Z+Down, Start (+Z+Down) 2 frames on frame p after the C-Up press, in the pause: Up-Right, Z let go (40 frames),
-- Start 6 frames to unpause (Up-Right held), then Up-Right 260 frames. Logs the pause frame, the dive depth and where he ends up.
local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua'); local OD=os.getenv('OUTD'); local lg=io.open(OD..'/pvar.txt','w')
local D='RDRAM'; local function u(a)return memory.read_u32_be(a,D)end
client.unpause(); pcall(emu.limitframerate,false); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,true)
local ok,err=xpcall(function()
  while emu.framecount()<3742 do emu.frameadvance() end
  movie.stop()
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  local base=memorysavestate.savecorestate()
  local B={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
  local function st(x,y,btn) local p={} for _,k in ipairs(B) do p[k]=false end for _,k in ipairs(btn) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=x,['Y Axis']=y},1); emu.frameadvance(); return L.snap() end
  for _,pl in ipairs({{1,'2f'},{6,'6f'}}) do
  for p=3,12 do
    memorysavestate.loadcorestate(base); local miny=1e9; local s; local paused=false; local pst=''
    s=st(0,-128,{'Z','C Up'}); s=st(0,-128,{'Z','C Up'})
    for i=3,p-1 do s=st(0,-128,{'Z'}) end
    local pre=L.snap(); pst=string.format('st %X (%.2f,%.2f,%.2f) w%d',pre.st,pre.x,pre.y,pre.z,pre.inw)
    s=st(0,-128,{'Z','Start'}); if pl[1]==6 then s=st(0,-128,{'Z','Start'}) end
    s=st(0,-128,{'Z'})
    for i=1,40 do s=st(127,127,{}); if s.mode==4 then paused=true end end
    for i=1,6 do s=st(127,127,{'Start'}) end
    for i=1,260 do s=st(127,127,{}); if s.y<miny then miny=s.y end end
    lg:write(string.format('Start held %s, pressed on frame %d after the C-Up press (before it: %s): paused %s; deepest y %.2f; after 260: (%.2f,%.2f,%.2f) st %X\n',
      pl[2],p,pst,tostring(paused),miny,s.x,s.y,s.z,s.st)); lg:flush()
  end end
  lg:close(); client.exit()
end,debug.traceback)
lg:write('ERROR '..tostring(err)..'\n'); lg:close(); client.exit()
