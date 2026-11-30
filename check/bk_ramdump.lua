-- bk_ramdump.lua -- Claude 2026-11-30: from a savestate, with optional inputs (as bk_actors.lua), write the RDRAM range CK_LO..CK_HI as
-- hex on the frames listed in CK_AT (comma list). env: CK_STATE, CK_OUT, CK_LO, CK_HI, CK_AT, CK_INPUTS
local D='RDRAM'
local BN={A='A',B='B',Z='Z',Start='Start',S='Start',L='L',R='R',Cu='C Up',Cd='C Down',Cl='C Left',Cr='C Right',Du='D Up',Dd='D Down',Dl='D Left',Dr='D Right'}
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local lo=tonumber(os.getenv('CK_LO')); local hi=tonumber(os.getenv('CK_HI')); local at={}; local last=0
  for v in string.gmatch(os.getenv('CK_AT') or '', '%d+') do at[tonumber(v)]=true; if tonumber(v)>last then last=tonumber(v) end end
  local o=assert(io.open(OUT,'w'))
  local function dump(fr) if not at[fr] then return end; local t={}; for a=lo,hi-1,4 do t[#t+1]=string.format('%08x',memory.read_u32_be(a,D)) end; o:write(fr..' '..table.concat(t,'')..'\n') end
  local segs={}; if os.getenv('CK_INPUTS') and os.getenv('CK_INPUTS')~='' then
    for l in io.lines(os.getenv('CK_INPUTS')) do local n,b,sx,sy=l:match('^%s*(%d+)%s+(%S+)%s+(-?%d+)%s+(-?%d+)')
      if n then local tt={}; if b~='-' then for k in b:gmatch('[^+]+') do tt[assert(BN[k],'bad button '..k)]=true end end; segs[#segs+1]={tonumber(n),tt,tonumber(sx),tonumber(sy)} end end end
  local fr=0; for _,sg in ipairs(segs) do for i=1,sg[1] do if fr>=last then break end; joypad.set(sg[2],1); joypad.setanalog({['X Axis']=sg[3],['Y Axis']=sg[4]},1); emu.frameadvance(); fr=fr+1; dump(fr) end end
  while fr<last do emu.frameadvance(); fr=fr+1; dump(fr) end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
