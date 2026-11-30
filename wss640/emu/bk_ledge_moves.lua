-- Claude 2026-11-19: untimed moves on the red-eye ledge before the trot / camera / dive, to get new start positions and facings.
-- LM_START = savestate standing on the lip; LM_OUT folder; LM_LIST = file in LM_OUT with one combo per line (tokens separated by spaces):
--   P  punch: B 3 frames                      J  jump: A 3 frames            JH  high jump: A 30 frames
--   B  barge: Z 20, Z+B 3                      BH barge with B held 40
--   F<dir>  crouch-face: Z 20, Z + full stick <dir> 20, Z 10, release       (dir = U UR R DR D DL L UL; the facing follows the camera + stick)
--   G<dir>  crouch-face then barge without standing up: Z 20, Z + stick 20, Z 10, Z+B 3      GH<dir> the same with B held 40
-- After every token: no input until x, z, facing and state have not changed for 150 frames (cap 1500). After the last one 300 more frames
-- (camera). No-lag patch on while moving, taken off for the save. Writes LM_OUT/<combo>.State and a line in LM_OUT/result-<list>.csv.
local OUT=os.getenv('LM_OUT'); local LIST=os.getenv('LM_LIST')
local D='RDRAM'; local function f(a)return memory.readfloat(a,true,D)end; local function u(a)return memory.read_u32_be(a,D)end
local BT={'A','B','Z','Start','C Up','C Down','C Left','C Right','L','R','DPad U','DPad D','DPad L','DPad R'}
local function step(sx,sy,keys) local p={} for _,k in ipairs(BT) do p[k]=false end for _,k in ipairs(keys or {}) do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=sx,['Y Axis']=sy},1); emu.frameadvance() end
local function rep(n,sx,sy,keys) for i=1,n do step(sx,sy,keys) end end
local DIR={U={0,127},UR={127,127},R={127,0},DR={127,-128},D={0,-128},DL={-128,-128},L={-128,0},UL={-128,127}}
local function key() return string.format('%08X %08X %08X %X',u(0x37CF70),u(0x37CF78),u(0x37D060),u(0x37DB34)) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false);pcall(client.invisibleemulation,true)
  for i=1,60 do emu.frameadvance() end
  local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
  local res=assert(io.open(OUT..'result-'..LIST:gsub('[^%w]','')..'.csv','a'))
  for l in io.lines(OUT..LIST) do if l:match('%S') then
    local name=l:gsub('%s+','_')
    savestate.load(os.getenv('LM_START'))
    local o1,o2=r32(0x8033E154),r32(0x8033E158); assert(o1==0x27BDFFE8,'unexpected code'); local T=0x807F0000
    local function patch(on) if on then w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0); w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0)
      else w32(0x8033E154,o1); w32(0x8033E158,o2) end end
    patch(true)
    local x0,y0,z0,yaw0=f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060); local miny=y0; local states={}; local total=0
    local function settle(extra) local last=key(); local same=0; local n=0
      while same<150 and n<1500 do step(0,0,{}); n=n+1; total=total+1; local k=key(); states[u(0x37DB34)]=true; local y=f(0x37CF74); if y<miny then miny=y end; if k==last then same=same+1 else same=0; last=k end end
      for i=1,(extra or 0) do step(0,0,{}) end; return n end
    local lastmove=0
    for tok in l:gmatch('%S+') do
      if tok=='P' then rep(3,0,0,{'B'})
      elseif tok=='J' then rep(3,0,0,{'A'})
      elseif tok=='JH' then rep(30,0,0,{'A'})
      elseif tok=='B' then rep(20,0,0,{'Z'}); rep(3,0,0,{'Z','B'})
      elseif tok=='BH' then rep(20,0,0,{'Z'}); rep(40,0,0,{'Z','B'})
      else local kind,dn=tok:match('^(%a%a?)_?(%u+)$'); kind=nil
        local h=tok:match('^GH'); local g=tok:match('^G'); local d=tok:gsub('^GH',''):gsub('^[FG]',''); local v=assert(DIR[d],'bad token '..tok)
        rep(20,0,0,{'Z'}); rep(20,v[1],v[2],{'Z'}); rep(10,0,0,{'Z'})
        if h then rep(40,0,0,{'Z','B'}) elseif g then rep(3,0,0,{'Z','B'}) end
      end
      lastmove=settle(0)
    end
    for i=1,300 do step(0,0,{}) end
    local sl='' for s,_ in pairs(states) do sl=sl..string.format('%X ',s) end
    local x,y,z,yaw,st=f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),u(0x37DB34)
    res:write(string.format('%s,%.6f,%.6f,%.6f,%.4f,%X,%.3f,%.3f,%.3f,%.4f,%.2f,%d,%s,%.4f\n',name,x,y,z,yaw,st,x-x0,y-y0,z-z0,yaw0,miny,lastmove,sl,f(0x37E33C))); res:flush()
    patch(false); savestate.save(OUT..name..'.State')
  end end
  res:close()
end,debug.traceback)
local h=io.open(OUT..'done-'..LIST:gsub('[^%w]','')..'.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close()
client.exit()
