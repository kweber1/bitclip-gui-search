-- addr.lua -- Claude 2026-11-20: RAM addresses (RDRAM offsets) per game version, shared by the tool's Lua scripts: local A=dofile(<this file>)(version)
-- PAL: from the project's traces. US 1.0 (NTSC): core2 variables are PAL - 0x9D0 (checked on a real savestate 2026-11-20: position, facing, state,
-- learned moves, tracker pointer, facing limits), the dt block and the room id PAL - 0x9E0, core1: camera yaw 0x280EC4, pad 0x285914, game timer 0x80275618.
return function(ver)
  local P={pos=0x37CF70,vel=0x37CE88,yaw=0x37D060,yawI=0x37D064,state=0x37DB34,inwater=0x37C931,grounded=0x37C930,cam=0x37E33C,trk=0x37CBD0,camstate=0x37E3C4,
           camblk=0x37E310,yawU=0x37D06C,yawB0=0x37D070,yawB1=0x37D074,abil=0x37CD70,upd=0x37F2B8,place={0x37CF70,0x37C9F0,0x37CBE8,0x37CBF8,0x37CF80},
           map32=0x383FB4,dtvi=0x384E64,vpyaw=0x280CE4,gt=0x275478,pad=0x285734,baf=0x37CBA0}  -- baf = BaFlags (baflag.c): byte 1 on a flight pad, byte 2 on a shock pad
  P.actorArr=0x36EAE0; P.rng=0x386AC0; P.refPts=0x363BF0; P.baAnim=0x37C8F0   -- suBaddieActorArray pointer, the random generator's words (bkstate.js)
  if ver=='PAL' or ver==nil or ver=='' then return P end
  if ver=='NTSC' then local N={}
    for k,v in pairs(P) do if type(v)=='number' then N[k]=v-0x9D0 end end
    N.place={}; for i,a in ipairs(P.place) do N.place[i]=a-0x9D0 end
    N.map32=P.map32-0x9E0; N.dtvi=P.dtvi-0x9E0; N.vpyaw=0x280EC4; N.gt=0x275618; N.pad=0x285914; N.actorArr=0x36E560; N.rng=0x3860E0; N.refPts=0x363220; N.baAnim=0x37BF20; return N end
  error('no address table for version '..tostring(ver))
end
