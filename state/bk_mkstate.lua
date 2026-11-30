-- bk_mkstate.lua -- Claude 2026-11-20: make a savestate with Banjo standing at a chosen place in a chosen room (PAL and US 1.0; MK_VER, MK_ADDR = ..\addr.lua).
-- env: MK_STATE (any savestate of this ROM in normal gameplay), MK_MAP (room id, decimal), MK_EXIT (way-in number), MK_POS "x,y,z" (optional),
--      MK_YAW (facing, optional), MK_ALLMOVES=1 (learn every move), MK_OUT (.State to write; MK_OUT..'.txt' gets the result).
-- The room change is the game's own (sGameState request, as in bk_warp_furnace_fun.lua); sGameState is found by scanning for getGameMode().
local D='RDRAM'
local function u8(a) return memory.read_u8(a,D) end local function u32(a) return memory.read_u32_be(a,D) end local function f(a) return memory.readfloat(a,true,D) end
local function wf(a,v) memory.writefloat(a,v,true,D) end local function w8(a,v) memory.write_u8(a,v,D) end
local OUT=os.getenv('MK_OUT'); local res='ERROR no result'
local ok,err=xpcall(function()
  local A=dofile(os.getenv('MK_ADDR'))(os.getenv('MK_VER') or 'PAL')
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false); pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('MK_STATE')); for i=1,4 do emu.frameadvance() end
  -- MK_SETB='ADDR:HEXBYTES,...' (RDRAM offsets): byte writes right after the load, before the room change (Claude 2026-11-21: the console's
  -- save data - file progress, collectibles, items - so the room is built with the console's game file)
  for ad,hx in (os.getenv('MK_SETB') or ''):gmatch('(%x+):(%x+)') do local a=tonumber(ad,16); for i=1,#hx,2 do memory.write_u8(a+(i-1)/2, tonumber(hx:sub(i,i+1),16), 'RDRAM') end end
  local function hi(x) return math.floor(x/65536)%65536 end local function lo(x) return x%65536 end local function sx16(x) if x>=32768 then return x-65536 end return x end
  local GM=nil
  for a=0x240000,0x3A0000-24,4 do local w0=u32(a)
    if hi(w0)==0x3C02 and u32(a+4)==0x03E00008 then local w2,w3,w4,w5=u32(a+8),u32(a+12),u32(a+16),u32(a+20)
      if hi(w2)==0x8C42 and hi(w3)==0x3C03 and hi(w4)==0x8C63 and w5==0x38620006 and lo(w0)==lo(w3) and lo(w2)==lo(w4) then GM=(lo(w0)*65536+sx16(lo(w2)))%0x800000; break end end end
  assert(GM,'game code not found (is this a Banjo-Kazooie savestate in gameplay?)'); local GS=GM-4
  -- MK_RNG='e0,e4,e8' (Claude 2026-11-24): the three words of the game's random number generator (PAL 0x80386AC0, US 1.0 0x803860E0),
  -- written just before the room change is asked for, so everything the room does with random numbers follows from this seed
  local rngdone=false
  local function setrng() local r=os.getenv('MK_RNG'); if rngdone or not r or r=='' then return end; local ra=((os.getenv('MK_VER') or 'PAL')=='PAL') and 0x386AC0 or 0x3860E0; local i=0
    for v in r:gmatch('[^,]+') do memory.write_u32_be(ra+4*i, tonumber(v), D); i=i+1 end; rngdone=true end
  local map=tonumber(os.getenv('MK_MAP')); local exit=tonumber(os.getenv('MK_EXIT') or '1')
  local function idle() local s=u32(A.state); return s==1 end
  if map and (map~=u32(A.map32) or os.getenv('MK_FORCE')=='1') then
    assert(u32(GS+4)==3,'the base savestate is not in normal gameplay'); assert(u8(GS+0x14)==0,'a room change is already pending in the base savestate')
    setrng(); w8(GS+0x15,map); w8(GS+0x16,exit); w8(GS+0x17,1); w8(GS+0x18,0); w8(GS+0x19,0); w8(GS+0x14,1)
    local n,still=0,0
    while n<3000 do emu.frameadvance(); n=n+1; if u32(A.map32)==map and u8(GS+0x14)==0 and u32(GS+4)==3 and idle() then still=still+1 else still=0 end; if still>=90 then break end end
    assert(u32(A.map32)==map,'the room did not load (room '..tostring(map)..', way in '..tostring(exit)..')')
  end
  setrng()
  if os.getenv('MK_ALLMOVES')=='1' then local v=u32(A.abil); memory.write_u32_be(A.abil, v - (v%0x100000) + 0xFFFFF, D) end
  local pos=os.getenv('MK_POS')
  if pos and pos~='' then local x,y,z=pos:match('([^,]+),([^,]+),([^,]+)'); x,y,z=tonumber(x),tonumber(y),tonumber(z)
    local function place() for _,a in ipairs(A.place) do wf(a,x); wf(a+4,y); wf(a+8,z) end wf(A.vel,0); wf(A.vel+4,0); wf(A.vel+8,0) end
    place(); emu.frameadvance(); place() end
  local yaw=tonumber(os.getenv('MK_YAW') or '')
  if yaw then wf(A.yaw,yaw); wf(A.yawI,yaw) end
  local n,still,lx,ly,lz=0,0,nil,nil,nil
  while n<900 do emu.frameadvance(); n=n+1; local x,y,z=u32(A.pos),u32(A.pos+4),u32(A.pos+8)
    if idle() and x==lx and z==lz then still=still+1 else still=0 end; lx,ly,lz=x,y,z; if still>=120 then break end end
  savestate.save(OUT)
  res=string.format('ok map %d pos %.6f %.6f %.6f yaw %.4f cam %.4f state %X settled %s', u32(A.map32), f(A.pos), f(A.pos+4), f(A.pos+8), f(A.yaw), f(A.vpyaw), u32(A.state), tostring(still>=120))
end,debug.traceback)
local h=io.open(OUT..'.txt','w'); h:write(ok and (res..'\n') or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
