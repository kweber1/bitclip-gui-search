-- Claude 2026-11-10: for each pause stop of a finished C-Up route (route-*/inputs.csv + phases.csv), try pressing Start d frames earlier/later
-- (frames inserted = copies of the frame before the press, or removed before it; everything after shifts with it, so the later pauses keep
-- their own timing) and play to the end: door top or not. Screenshot the press frame and the paused frame for each try. Console timing.
-- Env: OUTD (route dir, with /), START, STOPS 'name|phase prefix|dmin|dmax;...'
local OUT=os.getenv('OUTD'); local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua'); local D='RDRAM'
local function u(a) return memory.read_u32_be(a,D) end; local function f(a) return memory.readfloat(a,true,D) end
local ok,err=xpcall(function()
  client.unpause();pcall(client.SetSoundOn,false);pcall(emu.limitframerate,false)
  for i=1,60 do emu.frameadvance() end
  savestate.load(os.getenv('START'))
  do local function w32(a,v) memory.write_u32_be(a%0x800000,v,'RDRAM') end; local function r32(a) return memory.read_u32_be(a%0x800000,'RDRAM') end
    local o1,o2=r32(0x8033E154),r32(0x8033E158); local T=0x807F0000
    w32(T,0x24040002); w32(T+4,o1); w32(T+8,o2); w32(T+12,0x08000000|((0x8033E15C>>2)&0x3FFFFFF)); w32(T+16,0)
    w32(0x8033E154,0x08000000|((T>>2)&0x3FFFFFF)); w32(0x8033E158,0) end
  local IN={} for l in io.lines(OUT..'inputs.csv') do if not l:match('^sx') then local sx,sy,b=l:match('^(-?%d+),(-?%d+),(.*)$'); IN[#IN+1]={tonumber(sx),tonumber(sy),b} end end
  local PH={} for l in io.lines(OUT..'phases.csv') do PH[#PH+1]=l end
  local function play(t) local p={} for k in t[3]:gmatch('[^+]+') do p[k]=true end joypad.set(p,1); joypad.setanalog({['X Axis']=t[1],['Y Axis']=t[2]},1); emu.frameadvance() end
  local CS=assert(io.open(OUT..(os.getenv('CSV') or 'cues.csv'),'w')); CS:write('stop,d,press_frame,result,vy,x,y,z,facing,cam,sx,sy,buttons,shot,vy_now\n')
  local STOPS={} for x in os.getenv('STOPS'):gmatch('[^;]+') do local n,pre,a,b=x:match('([^|]+)|([^|]+)|(-?%d+)|(-?%d+)'); STOPS[#STOPS+1]={n,pre,tonumber(a),tonumber(b)} end
  local base=memorysavestate.savecorestate(); local done=0
  local K=tonumber(os.getenv('K')); local PXX,PYY,QXX,QYY=tonumber(os.getenv('PX')),tonumber(os.getenv('PY')),tonumber(os.getenv('QX')),tonumber(os.getenv('QY')); k2=nil
  for si,S in ipairs(STOPS) do
    local a=nil; for i=1,#PH do if PH[i]:sub(1,#S[2])==S[2] then a=i; break end end
    if a then
      local c0=a+math.min(S[3],0)-1   -- play the unchanged frames up to here once, then branch
      if S[1]=='pull' then for i=1,#PH do if PH[i]:sub(1,9)=='push held' then a=i; break end end; c0=a-1 end   -- v3: the pull is live (updates after the slide)
      memorysavestate.loadcorestate(base); for i=1,c0 do play(IN[i]) end; local CK=memorysavestate.savecorestate()
      for d=S[3],S[4] do
        memorysavestate.loadcorestate(CK)
        local seq={} for i=c0+1,a-1 do seq[#seq+1]=IN[i] end
        if S[1]~='pull' then if d>0 then for k=1,d do seq[#seq+1]=IN[a-1] end elseif d<0 then for k=1,-d do table.remove(seq) end end end
        local pressAt=#seq+1
        for i=a,#IN do seq[#seq+1]=IN[i] end
        local best=0; local res='no launch'; local rd=nil; local nm=string.format('%s_d%+d',S[1],d):gsub('+','p'):gsub('-','m')
        -- v2: from the first 'push held' frame on, play the push / pull live (hold the push until the slide, pull K updates after it;
        -- for the 'pull' stop K+d updates), because the slide time moves with the push time
        local ph=nil; for i=1,#PH do if PH[i]:sub(1,9)=='push held' then ph=i; break end end
        local live=(S[1]=='pull') and 1 or ((ph and ((a<ph) and (ph+d) or ph) or 1e9)-c0)
        local KK=K+((S[1]=='pull') and d or 0)
        for k,t in ipairs(seq) do
          if k>=live then
            local slid=false; local kc=0; local z0
            for i=1,4000 do z0=f(0x37CF78)
              if not slid then play({PXX,PYY,''}); if f(0x37CF78)-z0>1.0 and f(0x37CF78)>-1340 then slid=true end
              else local g=u(0x37F2B8); local sx2,sy2=PXX,PYY; if kc>=KK then sx2,sy2=QXX,QYY end
                if S[1]=='pull' and kc==KK and k2==nil then k2=1; client.screenshot(OUT..'cues/'..nm..'.png'); rd={f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),f(0x280CE4),sx2,sy2,'',f(0x37CE8C)} end
                repeat play({sx2,sy2,''}) until u(0x37F2B8)~=g; kc=kc+1 end
              local y,vy=f(0x37CF74),f(0x37CE8C)
              if y>-98 then if vy>2000 then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; best=vy end; break end
              if slid and vy<2 then break end end
            k2=nil; break
          end
          play(t)
          if k==pressAt then client.screenshot(OUT..'cues/'..nm..'.png'); rd={f(0x37CF70),f(0x37CF74),f(0x37CF78),f(0x37D060),f(0x280CE4),t[1],t[2],t[3],f(0x37CE8C)} end
          if k==pressAt+14 then client.screenshot(OUT..'cues/'..nm..'_menu.png') end
          local y,vy=f(0x37CF74),f(0x37CE8C)
          if y>-98 and vy>2000 and res=='no launch' then res=(vy>=4273) and 'DOORTOP' or 'LAUNCH'; best=vy; break end
        end
        if not rd then rd={0,0,0,0,0,0,0,'',0} end
        CS:write(string.format('%s,%d,%d,%s,%.2f,%.6f,%.6f,%.6f,%.6f,%.6f,%d,%d,%s,%s,%.6f\n',S[1],d,c0+pressAt,res,best,rd[1],rd[2],rd[3],rd[4],rd[5],rd[6],rd[7],rd[8],nm,rd[9])); CS:flush()
      end
      pcall(memorysavestate.removestate,CK)
    end
  end
  CS:close()
end,debug.traceback)
local h=io.open(OUT..'cues-done.txt','w'); h:write(ok and 'ok\n' or ('ERROR '..tostring(err)..'\n')); h:close(); client.exit()
