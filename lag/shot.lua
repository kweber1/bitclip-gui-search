-- shot.lua -- Claude 2026-11-20: screenshots of a first-person turn from a savestate, to see what is on screen at each facing.
-- env: SH_STATE (savestate), SH_OUT (folder + name prefix; writes <prefix>-<camera yaw>.png), SH_STEP (frames between shots, default 12), SH_N (shots, default 20)
local D='RDRAM'
local function f(a) return memory.readfloat(a,true,D) end
local ok,err=xpcall(function()
  client.unpause(); pcall(client.SetSoundOn,false); pcall(emu.limitframerate,false)
  for i=1,60 do emu.frameadvance() end; if movie.isloaded() then movie.stop() end; savestate.load(os.getenv('SH_STATE')); for i=1,20 do emu.frameadvance() end
  local out=os.getenv('SH_OUT'); local step=tonumber(os.getenv('SH_STEP') or '12'); local n=tonumber(os.getenv('SH_N') or '20')
  client.screenshot(out..'-third.png')
  for i=1,3 do joypad.set({['C Up']=true},1); emu.frameadvance() end
  for i=1,45 do emu.frameadvance() end
  for k=1,n do
    client.screenshot(string.format('%s-%03d.png',out,math.floor(f(0x280CE4)+0.5)))
    for i=1,step do joypad.setanalog({['X Axis']=127,['Y Axis']=0},1); emu.frameadvance() end
    for i=1,6 do emu.frameadvance() end
  end
end,debug.traceback)
if not ok then local h=io.open(os.getenv('SH_OUT')..'-error.txt','w'); h:write(tostring(err)); h:close() end
client.exit()
