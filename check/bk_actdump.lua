-- bk_actdump.lua -- Claude 2026-11-30: from a savestate, with optional inputs (as bk_actors.lua), write one actor's whole struct (0x180 bytes)
-- as hex on chosen frames, to see which fields change. env: CK_STATE, CK_OUT, CK_VER, CK_ADDR, CK_IDX, CK_FROM, CK_TO, CK_INPUTS
local D='RDRAM'
local function u32(a) return memory.read_u32_be(a,D) end
local BN={A='A',B='B',Z='Z',Start='Start',S='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right',Du='D Up',Dd='D Down',Dl='D Left',Dr='D Right'}
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  local A=dofile(os.getenv('CK_ADDR'))(os.getenv('CK_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); local idx=tonumber(os.getenv('CK_IDX')); local F0=tonumber(os.getenv('CK_FROM')); local F1=tonumber(os.getenv('CK_TO'))
  local function row(fr) if fr<F0 or fr>F1 then return end; local arr=u32(A.actorArr)-0x80000000; local act=arr+8+idx*0x180
    local t={string.format('%d %d %d',fr,u32(A.upd),u32(A.gt))}; for k=0,0x17C,4 do t[#t+1]=string.format('%08x',u32(act+k)) end; o:write(table.concat(t,' ')..'\n') end
  local segs={}; if os.getenv('CK_INPUTS') and os.getenv('CK_INPUTS')~='' then
    for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
      if n then local tt={}; if b~='-' then for k in b:gmatch('[^+]+') do tt[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),tt,tonumber(sx),tonumber(sy)} end end end
  local fr=0; row(0); for _,sg in ipairs(segs) do for i=1,sg[1] do if fr>=F1 then break end; joypad.set(sg[2],1); joypad.setanalog({['X Axis']=sg[3],['Y Axis']=sg[4]},1); emu.frameadvance(); fr=fr+1; row(fr) end end
  while fr<F1 do emu.frameadvance(); fr=fr+1; row(fr) end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
