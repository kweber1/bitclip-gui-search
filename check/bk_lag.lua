-- bk_lag.lua -- Claude 2026-11-20: play an input list in BizHawk with the real console's lag (PAL).
-- BizHawk never lags the way a PAL N64 does, so a route that lags on the console drifts apart from the emulator. This script hands every frame
-- the game builds to lag\lagserver.js (through a savestate file), gets back how long that frame's pacer wait is on a real console (2 or 3 VI...)
-- and sets the game's own frame-length target for that one update. The game then waits and steps exactly as the console does.
-- env: CK_STATE, CK_INPUTS ("<frames> <buttons or -> <stick x> <stick y>" per line), CK_OUT (csv), CK_ADDR (addr.lua), LAG_DIR (exchange folder),
--      LAG_OFF=1: only measure (no frame-length changes; shows where the console would lag).
local D='RDRAM'
local function u8(a) return memory.read_u8(a,D) end local function u16(a) return memory.read_u16_be(a,D) end local function u32(a) return memory.read_u32_be(a,D) end
local BN={A='A',B='B',Z='Z',Start='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right'}
-- the request also carries the sound timer's VI count (0x275804) and the pacer's VI count (0x280700): which VI starts the sound task
local SEL,TARGET,PACER=0x282E20,0x280704,0x8024BC44
local DEFRAG,DEFRAG_RET=0x802E4AC8,0x8024149C   -- PAL game_defrag (one pass of the heap tidy the game runs while it waits in the pacer) and where it returns to in the tidy thread      -- PAL: which display-list buffer is being built (core1 graphicscache), the pacer's frame length in VI (vimgr.c)
local OUT=os.getenv('CK_OUT'); local DIR=os.getenv('LAG_DIR'); local OFF=os.getenv('LAG_OFF')=='1'
local ok,err=xpcall(function()
  local A=dofile(os.getenv('CK_ADDR'))('PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  local segs={}
  for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
    if n then local t={}; if b~='-' then for k in b:gmatch('[^+]+') do t[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),t,tonumber(sx),tonumber(sy)} end end
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  -- CK_SET='ADDR=VALUE,...' (hex, RDRAM offsets): 32-bit writes right after the load, e.g. items and learned moves to match a console run
  for ad,v in (os.getenv('CK_SET') or ''):gmatch('(%x+)=(%x+)') do memory.write_u32_be(tonumber(ad,16),tonumber(v,16),D) end
  -- CK_SETAT='FRAME:ADDR=VALUE,...;FRAME:...' (hex RDRAM offsets, frame = input frames played so far): the same 32-bit writes later in the run
  -- (Claude 2026-11-21, DIAGNOSTIC re-placement like the console agent's place_xz before the punch)
  local setat={}; for blk in (os.getenv('CK_SETAT') or ''):gmatch('[^;]+') do local f,rest=blk:match('^(%d+):(.*)$'); if f then setat[tonumber(f)]=rest end end
  local native=u32(TARGET); if native<1 or native>5 then native=2 end
  local o=assert(io.open(OUT,'w')); o:write('frame,upd,gt,dtvi,x,y,z,yaw,state,vpyaw,n,want,draw_ms,cpu_ms,edge_ms\n')
  local audU=0; local audLast=0; local busy=0; local dfc=0; local dfn=0; local dft=nil   -- heap tidy since the last question: Count spent in it, number of passes
  local function ask(n,sel)        -- the frame in the other buffer is complete: the RDP draws it during this update
    savestate.save(DIR..'/f.State')
    local h=assert(io.open(DIR..'/req.tmp','w')); h:write(string.format('%d %d %d %d %d %d %d %d %d %d %d\n',n,1-sel,u32(A.gt),native,busy,dfc,dfn,u32(0x275804),u32(0x280700),audU,audLast)); audU=0; h:close(); dfc=0; dfn=0 os.remove(DIR..'/req.txt'); os.rename(DIR..'/req.tmp',DIR..'/req.txt')
    local t0=os.clock()
    while os.clock()-t0<30 do local a=io.open(DIR..'/ack.txt','r')
      if a then local s=a:read('*l'); a:close(); if s then local m,want,dr,cp,ed=s:match('^(%d+) (%d+) (%S+) (%S+) (%S+) ok'); if m and tonumber(m)==n then return tonumber(want),dr,cp,ed end end end end
    return nil end
  local sel=u32(SEL); local n=0; local last={0,'','',''}
  -- CPU work per update: the Count register at the pacer's entry (update and display list done) minus its value at the pacer's last return
  local entered=false; local cexit=nil; local hooked={}
  local function count() return emu.getregister('CP0 REG9')%0x100000000 end
  event.onmemoryexecute(function() dft=emu.getregister('CP0 REG9')%0x100000000; dfn=dfn+1 end,DEFRAG,'tidy_in')
  event.onmemoryexecute(function() if dft then dfc=dfc+(emu.getregister('CP0 REG9')%0x100000000-dft)%0x100000000; dft=nil end end,DEFRAG_RET,'tidy_out')
  -- the sound thread's frame routine (audioManager_handleFrameMsg, PAL 0x80240BE4, returns to 0x80240B28): Count it takes, and how much of that fell inside the update
  -- (on a console it lands in the update only when the sound timer fires there, so the server takes the emulator's share out and puts the console's in)
  local AUD,AUD_RET=0x80240BE4,0x80240B28; local inUpd=false; local audT=nil; local audIn=false
  event.onmemoryexecute(function() audT=count(); audIn=inUpd end,AUD,'aud_in')
  event.onmemoryexecute(function() if audT then local d=(count()-audT)%0x100000000; audLast=d; if audIn and inUpd then audU=audU+d end; audT=nil end end,AUD_RET,'aud_out')
  local inside=false
  event.onmemoryexecute(function() if inside then return end; inside=true   -- an interrupt on this very instruction runs it twice: count the call once
      local c=count(); if cexit then busy=(c-cexit)%0x100000000 else busy=0 end; entered=true; inUpd=false
      local ra=emu.getregister('ra_lo')%0x100000000; if not hooked[ra] then hooked[ra]=true; event.onmemoryexecute(function() cexit=count(); inside=false; inUpd=true end,ra,'pacer_exit') end end,PACER,'pacer_entry')
  local function row(fr) o:write(string.format('%d,%d,%d,%d,%08X,%08X,%08X,%08X,%X,%08X,%d,%d,%s,%s,%s\n',fr,u32(A.upd),u32(A.gt),u32(A.dtvi),u32(A.pos),u32(A.pos+4),u32(A.pos+8),u32(A.yaw),u32(A.state),u32(A.vpyaw),n,last[1],last[2],last[3],last[4])) end
  row(0); local fr=0
  for _,s in ipairs(segs) do for i=1,s[1] do if setat[fr] then for ad,v in setat[fr]:gmatch('(%x+)=(%x+)') do memory.write_u32_be(tonumber(ad,16),tonumber(v,16),D) end end; joypad.set(s[2],1); joypad.setanalog({['X Axis']=s[3],['Y Axis']=s[4]},1); emu.frameadvance(); fr=fr+1
      if entered then entered=false; sel=u32(SEL); n=n+1; local want,dr,cp,ed=ask(n,sel)   -- the game is in its pacer: the frame in the other buffer is being drawn
        if want then last={want,dr,cp,ed}; if not OFF then memory.write_u32_be(TARGET,math.max(want,native),D) end else last={0,'','',''} end end
      row(fr) end end
  o:close(); local h=io.open(DIR..'/req.tmp','w'); h:write('-1 0 0 0\n'); h:close(); os.remove(DIR..'/req.txt'); os.rename(DIR..'/req.tmp',DIR..'/req.txt')
end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
