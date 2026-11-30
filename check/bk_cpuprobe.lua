-- bk_cpuprobe.lua -- Claude 2026-11-20: how much work does the game's CPU side do per update? (PAL, BizHawk Mupen64Plus pure interpreter)
-- Hooks the frame pacer (vimgr.c viMgr_func_8024BFD8, PAL 0x8024BC44): at its entry the update and its display list are done, at its return the next
-- update starts. Writes the CPU's Count register at both, per update. env: CK_STATE, CK_OUT, CK_FRAMES (emulator frames to run, default 120), CK_INPUTS (optional)
local D='RDRAM'; local PACER=0x8024BC44
local function u32(a) return memory.read_u32_be(a,D) end
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w'))
  local regs=emu.getregisters(); local names={} for k,_ in pairs(regs) do names[#names+1]=k end table.sort(names); o:write('# registers: '..table.concat(names,' ')..'\n')
  local cname=nil for _,k in ipairs(names) do local l=k:lower(); if l:find('count') or l=='cp0 reg9' or l=='cp0_9' or l=='cop0 reg9' then cname=cname or k end end
  o:write('# count register: '..tostring(cname)..'\n'); local tc=pcall(emu.totalexecutedcycles); o:write('# totalexecutedcycles: '..tostring(tc)..'\n')
  local function now() local a=cname and emu.getregister(cname) or -1; local b=-1; if tc then b=emu.totalexecutedcycles() end; return a,b end
  local n=0; local pend=nil; local exitcb=nil
  o:write('n,upd,what,count,cycles,dtvi,frame\n'); local fr=0
  local function atexit() local a,b=now(); o:write(string.format('%d,%d,exit,%d,%d,%d,%d\n',n,u32(0x37F2B8),a,b,u32(0x384E64),fr)) end
  local ra_hooked={}
  event.onmemoryexecute(function() local a,b=now(); n=n+1; o:write(string.format('%d,%d,entry,%d,%d,%d,%d\n',n,u32(0x37F2B8),a,b,u32(0x384E64),fr))
      local ra=emu.getregister('ra_lo'); if ra then ra=ra%0x100000000; if not ra_hooked[ra] then ra_hooked[ra]=true; event.onmemoryexecute(atexit,ra,'pacer_exit'); o:write(string.format('# return address %08X\n',ra)) end end
    end,PACER,'pacer_entry')
  local N=tonumber(os.getenv('CK_FRAMES') or '120')
  for i=1,N do emu.frameadvance(); fr=fr+1 end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
