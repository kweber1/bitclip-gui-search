-- Claude 2026-11-13: play recorded combo inputs (CSVS 'a.csv;b.csv') from START with console timing; log every game update from frame FROM on.
local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua'); local D='RDRAM'
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end
  savestate.load(os.getenv('START'))
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  local base=memorysavestate.savecorestate(); local FROM=tonumber(os.getenv('FROM'))
  for c in os.getenv('CSVS'):gmatch('[^;]+') do
    memorysavestate.loadcorestate(base)
    local fo=assert(io.open(c:gsub('%.csv$','-trace.txt'),'w')); fo:write('frame upd timer par state x y z vy inw gnd mode stick\n')
    local fr=0; local g=memory.read_u32_be(0x37F2B8,D); local n=0
    for l in io.lines(c) do if not l:match('^sx') then
      local sx,sy,b=l:match('^(-?%d+),(-?%d+),(.*)$'); local p={} for k in b:gmatch('[^+]+') do p[k]=true end
      joypad.set(p,1); joypad.setanalog({['X Axis']=tonumber(sx),['Y Axis']=tonumber(sy)},1); emu.frameadvance(); fr=fr+1
      local g2=memory.read_u32_be(0x37F2B8,D)
      if g2~=g then n=n+1; g=g2
        if fr>=FROM then local s=L.snap(); fo:write(string.format('%d %d %d %d %X %.3f %.3f %.3f %.2f %d %d %d %s,%s%s\n',fr,n,s.t,s.t%2,s.st,s.x,s.y,s.z,s.vy,s.inw,s.gnd,s.mode,sx,sy,b~='' and (' '..b) or '')) end end
    end end
    fo:close()
  end
end,debug.traceback)
local h=io.open(os.getenv('DONE'),'w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
