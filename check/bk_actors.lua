-- bk_actors.lua -- Claude 2026-11-30: log the room's actors every frame from a savestate (for check/actors_check.js).
-- env: CK_STATE (savestate), CK_OUT (text file), CK_FRAMES (frames to run, Banjo gets no input), CK_VER (PAL | NTSC), CK_ADDR (addr.lua).
-- One line per frame: frame update-counter global-timer rng0 banjo-x y z state point1-x point1-z point2-x banjo-anim-timer frames-of-the-update (dtvi) rng1 rng2 | then per live actor: index:id:state:x:y:z:yaw:anim-timer:sound-timer:anim-id
-- (floats as hex words).
local D='RDRAM'
local function u8(a) return memory.read_u8(a,D) end local function u32(a) return memory.read_u32_be(a,D) end
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  local A=dofile(os.getenv('CK_ADDR'))(os.getenv('CK_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); local N=tonumber(os.getenv('CK_FRAMES') or '300')
  local function refs() local p=u32(A.refPts); if p<0x80000000 or p>0x80800000 then return '0 0 0 0' end; local b=u32(p-0x80000000)-0x80000000
    local ac=u32(A.baAnim); local at=0; if ac>0x80000000 and ac<0x80800000 then local am=u32(ac-0x80000000); if am>0x80000000 and am<0x80800000 then at=u32(am-0x80000000+0x14) end end
    return string.format('%08x %08x %08x %08x',u32(b+12),u32(b+20),u32(b+24),at) end   -- Banjo's model point 1 (x, z), point 2 x, his animation timer
  local function row(fr) local t={string.format('%d %d %d %08x %08x %08x %08x %08x %s %d %08x %08x |',fr,u32(A.upd),u32(A.gt),u32(A.rng),u32(A.pos),u32(A.pos+4),u32(A.pos+8),u32(A.state),refs(),u32(A.dtvi),u32(A.rng+4),u32(A.rng+8))}
    local arr=u32(A.actorArr); if arr>0x80000000 and arr<0x80800000 then arr=arr-0x80000000; local n=u32(arr)
      for i=0,math.min(n,400)-1 do local act=arr+8+i*0x180; local m=u32(act)
        if m>0x80000000 and m<0x80800000 then local w44=u32(act+0x44); local id=(w44>>14)&0x3FF; local st=u32(act+0x10)>>26
          local ac=u32(act+0x14); local at,an=0,0; if ac>0x80000000 and ac<0x80800000 then ac=ac-0x80000000; local am=u32(ac); an=u32(ac+0x1C); if am>0x80000000 and am<0x80800000 then at=u32(am-0x80000000+0x14) end end
          t[#t+1]=string.format(' %d:%x:%d:%08x:%08x:%08x:%08x:%08x:%08x:%x',i,id,st,u32(act+4),u32(act+8),u32(act+12),u32(act+0x50),at,u32(act+0x114),an) end end end
    o:write(table.concat(t)..'\n') end
  row(0); for fr=1,N do emu.frameadvance(); row(fr) end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
