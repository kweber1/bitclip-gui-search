-- Claude 2026-11-10: C-Up dive variants from the user's C-up_strat.bk2. Play the movie to frame 3742 (first person, Down+Z held), then for each d:
-- C-Up+Z+Down 2 frames, Z+Down until d frames after the C-Up press, then Up-Right with Z let go, no pause, 220 frames. Log the dive depth.
local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua'); local OD=os.getenv('OUTD'); local lg=io.open(OD..'/var.txt','w')
client.unpause(); pcall(emu.limitframerate,false); pcall(client.SetSoundOn,false); pcall(client.invisibleemulation,true)
local ok,err=xpcall(function()
  while emu.framecount()<3742 do emu.frameadvance() end
  movie.stop(); local base=memorysavestate.savecorestate()
  local B={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
  local function st(x,y,btn) local p={} for _,k in ipairs(B) do p[k]=false end for _,k in ipairs(btn) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=x,['Y Axis']=y},1); emu.frameadvance(); return L.snap() end
  local function run(d,tag,detail)
    memorysavestate.loadcorestate(base); local miny,minf=1e9,0; local seq=''; local last=-1; local f=0; local s
    local function rec(s) f=f+1; if s.st~=last then seq=seq..string.format('%d:%X ',f,s.st); last=s.st end; if s.y<miny then miny,minf=s.y,f end
      if detail then lg:write(string.format('   f%d st %X w%d (%.3f,%.3f,%.3f) vy %.1f yaw %.2f\n',f,s.st,s.inw,s.x,s.y,s.z,s.vy,s.yaw)) end end
    rec(st(0,-128,{'Z','C Up'})); rec(st(0,-128,{'Z','C Up'}))
    for i=3,d do rec(st(0,-128,{'Z'})) end
    for i=1,220 do s=L.snap(); rec(st(127,127,{})) if detail and i>60 then detail=false end end
    lg:write(string.format('%s d=%d: deepest y %.2f on frame %d; after 220: (%.3f,%.3f,%.3f) st %X vy %.2f | %s\n',tag,d,miny,minf,s.x,s.y,s.z,s.st,s.vy,seq)); lg:flush()
  end
  for d=2,14 do run(d,'nopause',d==5) end
  lg:close(); client.exit()
end,debug.traceback)
lg:write('ERROR '..tostring(err)..'\n'); lg:close(); client.exit()
