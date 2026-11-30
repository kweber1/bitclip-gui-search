-- Read-only PAL MAP93 actor instance probe for Door of Grunty geometry.
local OUT='E:/banjo/research/dog/pal-repeatability-20261025/dog-actor-instance.txt'
local FIX='E:/banjo/research/810/loop/CLIP134113122-before-final-cancel.State'
local D='RDRAM'
local function a(x) return x%0x800000 end
local function u(x) return memory.read_u32_be(a(x),D) end
local function f(x) return memory.readfloat(a(x),true,D) end
local function ptr(p) return p>=0x80000400 and p<0x80800000 end
local s=assert(io.open(OUT,'w'));s:setvbuf('no')
local ok,err=xpcall(function()
  savestate.load(FIX);client.unpause()
  assert(u(0x80383FB4)==0x93,'MAP93 required')
  local arr=nil
  for addr=0x8036D000,0x80371000,4 do
    local v=u(addr)
    if ptr(v) and v<0x807FFE00 then
      local n0,cap=u(v),u(v+4)
      if n0>0 and n0<300 and cap>=n0 and cap<400 and ptr(u(v+8)) then
        local mk=u(v+8)
        local id=(u(mk+0x14)>>11)&0x3FF
        if id>0 and id<0x300 then
          arr=v
          s:write(string.format('candidate_global=%08X array=%08X n=%d cap=%d firstid=%03X\n',addr,v,n0,cap,id))
          break
        end
      end
    end
  end
  assert(arr,'PAL actor array pointer not found')
  local n=u(arr)
  s:write(string.format('actor_array=%08X count=%d\n',arr,n))
  for i=0,n-1 do
    local p=arr+8+i*0x180
    local mk=u(p)
    if ptr(mk) then
      local id=(u(mk+0x14)>>11)&0x3FF
      if id==0x264 or id==0x102 then
        s:write(string.format('i=%d mk=%03X ptr=%08X xyz=(%.3f,%.3f,%.3f) yaw=%.3f scale=%.3f marker_yaw=%d model=%03X coll=%d\n',
          i,id,p,f(p+4),f(p+8),f(p+12),f(p+0x50),f(p+0x128),(u(mk+0x14)>>23)&0x1FF,
          (memory.read_u16_be(a(mk+0x3E),D)>>2)&0x1FFF,u(mk+0x2C)&1))
      end
    end
  end
  s:write('LuaBatchCompleted true\n')
end,debug.traceback)
if not ok then s:write('ERROR '..tostring(err)..'\n') end
s:close();client.exit()
