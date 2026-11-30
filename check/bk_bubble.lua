-- bk_bubble.lua -- Claude 2026-11-20: 640 water switch skip, parked under the tunnel roof (swim idle, state 2D): on which updates do the ripple and the bubble appear?
-- bsswim_idle_update spawns a ripple (PAL call at 0x802B580C) and a bubble (emit call at 0x802B5384) only when gGlobalTimer & 7 == 0, each with a 50 % chance.
-- env: CK_STATE, CK_OUT (csv), CK_SHOT (folder for screenshots), CK_FRAMES
local D='RDRAM'; local function u32(a) return memory.read_u32_be(a,D) end
local OUT=os.getenv('CK_OUT'); local SHOT=os.getenv('CK_SHOT'); local N=tonumber(os.getenv('CK_FRAMES') or '1500')
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); o:write('frame,gt,gt_mod8,event,state,x,y,z\n')
  local ev={}; local fr=0
  event.onmemoryexecute(function() ev[#ev+1]='ripple' end,0x802B580C,'ripple')
  event.onmemoryexecute(function() ev[#ev+1]='bubble' end,0x802B5384,'bubble')
  event.onmemoryexecute(function() ev[#ev+1]='bubble_try' end,0x802B584C,'bubble_try')
  local shots=0; local want={}
  for i=1,N do emu.frameadvance(); fr=fr+1
    local gt=u32(0x275478)
    for _,e in ipairs(ev) do o:write(string.format('%d,%d,%d,%s,%X,%.3f,%.3f,%.3f\n',fr,gt,gt%8,e,u32(0x37D160)%256,memory.readfloat(0x37C5A0,true,D),memory.readfloat(0x37C5A4,true,D),memory.readfloat(0x37C5A8,true,D)))
      if (e=='bubble' or e=='ripple') and shots<3 and fr>100 then shots=shots+1; for _,d in ipairs({2,8,20}) do want[fr+d]=string.format('%s-%d-plus%d',e,shots,d) end end end
    ev={}
    if want[fr] then pcall(client.screenshot,SHOT..'/'..want[fr]..'.png') end
    if fr==100 then pcall(client.screenshot,SHOT..'/parked.png') end
  end
  o:close()
end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
