-- Claude 2026-11-10: play a BK2 (--movie) and log every frame: inputs, position, velocity, state, facing, camera, game timer. Screenshot every 2nd frame.
local L=dofile('E:/banjo/scripts/bk_76_hr_lib.lua'); local OD=os.getenv('OUTD')
local lg=io.open(OD..'/log.csv','w'); lg:write('n,x_ax,y_ax,btn,map,state,inw,gnd,x,y,z,vx,vy,vz,yaw,yawi,cam,cst,mode,t\n')
client.unpause(); pcall(emu.limitframerate,false); pcall(client.SetSoundOn,false)
local ok,err=xpcall(function()
  local n=movie.length()
  while true do
    if client.ispaused() then client.unpause() end
    emu.frameadvance(); local fc=emu.framecount(); local s=L.snap(); local j=movie.getinput(fc-1) or {}
    local b='' for _,k in ipairs({'P1 A','P1 B','P1 Z','P1 Start','P1 C Up','P1 C Down','P1 C Left','P1 C Right','P1 L','P1 R'}) do if j[k] then b=b..k:sub(4)..'+' end end
    lg:write(string.format('%d,%s,%s,%s,%X,%X,%d,%d,%.3f,%.3f,%.3f,%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%d,%X,%d\n',fc,tostring(j['P1 X Axis']),tostring(j['P1 Y Axis']),b,s.map,s.st,s.inw,s.gnd,s.x,s.y,s.z,s.vx,s.vy,s.vz,s.yaw,s.yawi,s.cam,s.cst,s.mode,s.t))
    if fc%2==0 then client.screenshot(OD..string.format('/shots/f_%05d.png',fc)) end
    if fc>=n then lg:close(); client.exit() end
  end
end,debug.traceback)
lg:write('ERROR '..tostring(err)..'\n'); lg:close(); client.exit()
