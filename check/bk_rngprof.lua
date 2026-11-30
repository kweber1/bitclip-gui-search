-- bk_rngprof.lua -- Claude 2026-11-30: who draws the game's random numbers. From a savestate (US 1.0 or PAL addresses from the decompilation's link maps; inputs as bk_actors.lua),
-- an execute callback on randf (0x8034A390) records each call's return address; calls through randf2 / randi2 / func_8034A6FC /
-- rand_shuffle are followed one frame up the stack to their caller. One line per frame: frame update-counter | addr addr ...
-- (wrapper calls as wrapper>caller). env: CK_STATE, CK_OUT, CK_FRAMES, CK_INPUTS, CK_UPD (hex address of the update counter), CK_VER (PAL: PAL addresses)
local D='RDRAM'
local function u32(a) return memory.read_u32_be(a,D) end
local BN={A='A',B='B',Z='Z',Start='Start',S='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right',Du='D Up',Dd='D Down',Dl='D Left',Dr='D Right'}
local PAL=os.getenv('CK_VER')=='PAL'
local RANDF=PAL and 0x8034A7E0 or 0x8034A390
local W=PAL and {{0x8034AB4C,0x8034ABA4,20,'f6fc'},{0x8034ABA4,0x8034ABD8,20,'randf2'},{0x8034AC0C,0x8034AC5C,20,'randi2'},{0x8034ACAC,0x8034AD50,28,'shuffle'}}
  or {{0x8034A6FC,0x8034A754,20,'f6fc'},{0x8034A754,0x8034A788,20,'randf2'},{0x8034A7BC,0x8034A80C,20,'randi2'},{0x8034A85C,0x8034A900,28,'shuffle'}}
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); local N=tonumber(os.getenv('CK_FRAMES') or '120'); local UPD=tonumber(os.getenv('CK_UPD') or '0',16)
  local calls={}
  event.onmemoryexecute(function()
    local r=emu.getregisters(); local ra=r['ra_lo'] & 0xFFFFFFFF; local sp=r['sp_lo'] & 0xFFFFFFFF; local tag=string.format('%x',ra)
    for _,w in ipairs(W) do if ra>=w[1] and ra<w[2] then local c=u32((sp+w[3]) & 0x7FFFFF); tag=w[4]..'>'..string.format('%x',c); break end end
    calls[#calls+1]=tag end, RANDF, 'randf', 'System Bus')
  local function row(fr) o:write(fr..' '..(UPD>0 and u32(UPD) or 0)..' | '..table.concat(calls,' ')..'\n'); calls={} end
  local segs={}; if os.getenv('CK_INPUTS') and os.getenv('CK_INPUTS')~='' then
    for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
      if n then local tt={}; if b~='-' then for k in b:gmatch('[^+]+') do tt[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),tt,tonumber(sx),tonumber(sy)} end end end
  local fr=0; for _,sg in ipairs(segs) do for i=1,sg[1] do if fr>=N then break end; joypad.set(sg[2],1); joypad.setanalog({['X Axis']=sg[3],['Y Axis']=sg[4]},1); emu.frameadvance(); fr=fr+1; row(fr) end end
  while fr<N do emu.frameadvance(); fr=fr+1; row(fr) end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
