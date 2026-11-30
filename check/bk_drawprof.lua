-- bk_drawprof.lua -- Claude 2026-11-30: bk_rngprof.lua plus what the game draws: at the start of the cube draw (func_80302C94) the
-- viewport V:x,y,z,pitch,yaw; at every eye blink (func_803255FC, run for each drawn actor with ACTOR_FLAG_UNKNOWN_8) B:x,z,state,count of the actor
-- (before the call), so the simulator's visibility can be compared actor by actor; at every new actor prop (func_8032F21C: a marker
-- spawned or moved to another cube) C:marker id:x,y,z; before each actor's update call A:x,z (so the numbers after it are that actor's). (A new file name: BizHawk keeps a config per Lua file.)
-- who draws the game's random numbers. From a savestate (US 1.0 or PAL addresses from the decompilation's link maps; inputs as bk_actors.lua),
-- an execute callback on randf (0x8034A390) records each call's return address; calls through randf2 / randi2 / func_8034A6FC /
-- rand_shuffle are followed one frame up the stack to their caller. One line per frame: frame update-counter | addr addr ...
-- (wrapper calls as wrapper>caller). CK_PROBE=hex,hex: P:function>caller at those function entries. env: CK_STATE, CK_OUT, CK_FRAMES, CK_INPUTS, CK_UPD (hex address of the update counter), CK_VER (PAL: PAL addresses)
local D='RDRAM'
local function u32(a) return memory.read_u32_be(a,D) end
local BN={A='A',B='B',Z='Z',Start='Start',S='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right',Du='D Up',Dd='D Down',Dl='D Left',Dr='D Right'}
local PAL=os.getenv('CK_VER')=='PAL'
local RANDF=PAL and 0x8034A7E0 or 0x8034A390
local W=PAL and {{0x8034AB4C,0x8034ABA4,20,'f6fc'},{0x8034ABA4,0x8034ABD8,20,'randf2'},{0x8034AC0C,0x8034AC5C,20,'randi2'},{0x8034ACAC,0x8034AD50,28,'shuffle'}}
  or {{0x8034A6FC,0x8034A754,20,'f6fc'},{0x8034A754,0x8034A788,20,'randf2'},{0x8034A7BC,0x8034A80C,20,'randi2'},{0x8034A85C,0x8034A900,28,'shuffle'}}
local BLINK=PAL and 0x80325A4C or 0x803255FC; local NEWPROP=PAL and 0x8032F66C or 0x8032F21C; local CUBES=PAL and 0x80302E34 or 0x80302C94; local VP=PAL and 0x80280CD0 or 0x80280EB0
local function f32(a) return memory.readfloat(a & 0x7FFFFF,true,D) end
local ACTCALL=PAL and {0x80326DF4,0x80326E40} or {0x803269A4,0x803269F0}   -- the actor loop's two update calls (func_803268B4): s0 = the actor
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); local N=tonumber(os.getenv('CK_FRAMES') or '120'); local UPD=tonumber(os.getenv('CK_UPD') or '0',16)
  local calls={}
  event.onmemoryexecute(function()
    local r=emu.getregisters(); local ra=r['ra_lo'] & 0xFFFFFFFF; local sp=r['sp_lo'] & 0xFFFFFFFF; local tag=string.format('%x',ra)
    for _,w in ipairs(W) do if ra>=w[1] and ra<w[2] then local c=u32((sp+w[3]) & 0x7FFFFF); tag=w[4]..'>'..string.format('%x',c)
      if PAL and w[4]=='randf2' and c>=0x8030917C and c<0x80309300 then tag=tag..string.format('<%x',u32((sp+24+68) & 0x7FFFFF)) end; break end end   -- mapModel_getFloorYWithFilter: its caller too
    calls[#calls+1]=tag end, RANDF, 'randf', 'System Bus')
  event.onmemoryexecute(function()
    local a=emu.getregisters()['a0_lo'] & 0x7FFFFF; local w=u32(a+0x124)
    calls[#calls+1]=string.format('B:%.0f,%.0f,%d,%d',f32(a+4),f32(a+12),(w>>4)&3,(w>>1)&7) end, BLINK, 'blink', 'System Bus')
  event.onmemoryexecute(function()
    local r=emu.getregisters(); local p=r['a1_lo'] & 0x7FFFFF; local m=r['a2_lo'] & 0x7FFFFF
    calls[#calls+1]=string.format('C:%x:%d,%d,%d',(u32(m+0x14)>>11)&0x3FF,memory.read_s32_be(p,D),memory.read_s32_be(p+4,D),memory.read_s32_be(p+8,D)) end, NEWPROP, 'newprop', 'System Bus')
  for _,pc in ipairs(ACTCALL) do event.onmemoryexecute(function()
    local a=emu.getregisters()['s0_lo'] & 0x7FFFFF; calls[#calls+1]=string.format('A:%.0f,%.0f',f32(a+4),f32(a+12)) end, pc, 'act'..pc, 'System Bus') end
  event.onmemoryexecute(function()
    calls[#calls+1]=string.format('V:%.3f,%.3f,%.3f,%.4f,%.4f',f32(VP),f32(VP+4),f32(VP+8),f32(VP+16),f32(VP+20)) end, CUBES, 'cubes', 'System Bus')
  -- CK_PROBE=addr,addr,...: at each function entry P:addr>ra (who called it), e.g. the particle emitters' callers
  for a in (os.getenv('CK_PROBE') or ''):gmatch('[%x]+') do local pc=tonumber(a,16); event.onmemoryexecute(function()
    calls[#calls+1]=string.format('P:%x>%x',pc,emu.getregisters()['ra_lo'] & 0xFFFFFFFF) end, pc, 'probe'..a, 'System Bus') end
  local function row(fr) o:write(fr..' '..(UPD>0 and u32(UPD) or 0)..' | '..table.concat(calls,' ')..'\n'); calls={} end
  local segs={}; if os.getenv('CK_INPUTS') and os.getenv('CK_INPUTS')~='' then
    for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
      if n then local tt={}; if b~='-' then for k in b:gmatch('[^+]+') do tt[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),tt,tonumber(sx),tonumber(sy)} end end end
  local fr=0; for _,sg in ipairs(segs) do for i=1,sg[1] do if fr>=N then break end; joypad.set(sg[2],1); joypad.setanalog({['X Axis']=sg[3],['Y Axis']=sg[4]},1); emu.frameadvance(); fr=fr+1; row(fr) end end
  while fr<N do emu.frameadvance(); fr=fr+1; row(fr) end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
