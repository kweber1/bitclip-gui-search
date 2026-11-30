-- bk_hitdump.lua -- Claude 2026-11-30: from a savestate (Banjo gets no input), dump one actor's bone matrices (marker->unk20, the
-- AnimMtxList of its last draw), position, rotation and animation timer on chosen frames, to compare its hitboxes with the simulator.
-- env: CK_STATE, CK_OUT, CK_VER, CK_ADDR, CK_IDX (actor array index), CK_FROM / CK_TO (frames), CK_BONES (comma list of bone indices)
local D='RDRAM'
local function u32(a) return memory.read_u32_be(a,D) end
local OUT=os.getenv('CK_OUT'); local ok,err=xpcall(function()
  local A=dofile(os.getenv('CK_ADDR'))(os.getenv('CK_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('CK_STATE'))
  local o=assert(io.open(OUT,'w')); local idx=tonumber(os.getenv('CK_IDX')); local F0=tonumber(os.getenv('CK_FROM')); local F1=tonumber(os.getenv('CK_TO'))
  local bones={}; for b in string.gmatch(os.getenv('CK_BONES') or '', '%d+') do bones[#bones+1]=tonumber(b) end
  for fr=1,F1 do emu.frameadvance()
    if fr>=F0 then local arr=u32(A.actorArr)-0x80000000; local act=arr+8+idx*0x180; local m=u32(act)-0x80000000
      local t={string.format('%d %d %08x %08x %08x %08x %08x %08x %08x %08x %08x %08x',fr,u32(A.upd),u32(A.pos),u32(A.pos+4),u32(A.pos+8),u32(act+4),u32(act+8),u32(act+12),u32(act+0x68),u32(act+0x50),u32(act+0x64),u32(act+0x6C))}
      local ac=u32(act+0x14); if ac>0x80000000 then local am=u32(ac-0x80000000); if am>0x80000000 then t[#t+1]=string.format('%08x',u32(am-0x80000000+0x14)) end end
      local l=u32(m+0x20); t[#t+1]='|'; if l>0x80000000 then l=l-0x80000000; t[#t+1]=string.format('n=%d',u32(l+0x40))
        for _,b in ipairs(bones) do local p=l+0x48+b*0x40; local w={}; for k=0,15 do w[#w+1]=string.format('%08x',u32(p+4*k)) end; t[#t+1]=b..':'..table.concat(w,',') end end
      local r=u32(A.refPts); if r>0x80000000 then local bb=u32(r-0x80000000)-0x80000000; t[#t+1]=string.format('| ref1 %08x %08x %08x ref2 %08x %08x %08x',u32(bb+12),u32(bb+16),u32(bb+20),u32(bb+24),u32(bb+28),u32(bb+32)) end
      local pm=u32((os.getenv('CK_VER')=='NTSC') and 0x37BF70 or 0x37C940); if pm>0x80000000 then pm=pm-0x80000000; local pp=u32(pm)-0x80000000; local function s16(a) local v=memory.read_u16_be(a,D); if v>=0x8000 then v=v-0x10000 end; return v end
        t[#t+1]=string.format('| pm u14_21 %d prop %d %d %d unk38 %d %d %d',(u32(pm+0x14)>>21)&1,s16(pp+4),s16(pp+6),s16(pp+8),s16(pm+0x38),s16(pm+0x3A),s16(pm+0x3C)) end
      o:write(table.concat(t,' ')..'\n') end end
  o:close() end,debug.traceback)
local h=io.open(OUT..'.done','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
