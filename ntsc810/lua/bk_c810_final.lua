-- Claude 2026-11-25: BizHawk NTSC 1.0, the final egg-lag punch cancel of a route, from the state saved by the route check
-- (env STATE). FORCED frame times (DIAGNOSTIC): every update 3 VI, one 2-VI update at pattern index k. A is held from B to the end.
-- Output env OUT .. 'final.txt'.
local OUT = os.getenv('OUT'); local STATE_F = os.getenv('STATE'); local D = 'RDRAM'
local function u(a) return memory.read_u32_be(a % 0x800000, D) end
local function f(a) return memory.readfloat(a % 0x800000, true, D) end
local spack, sunpack = string.pack, string.unpack
local function f32(x) return (sunpack('<f', spack('<f', x))) end
local POS = 0x37C5A0; local YAW = 0x37C690; local STATE = 0x37D164; local DT = 0x384480; local DTVI = 0x384484
local lg = assert(io.open(OUT .. 'final.txt', 'w')); local function W(fmt, ...) lg:write(string.format(fmt, ...) .. '\n'); lg:flush() end
local function st(b) joypad.setanalog({ ['X Axis'] = 0, ['Y Axis'] = 0 }, 1); joypad.set(b or {}, 1); emu.frameadvance() end
local function NB(n, b) for i = 1, n do st(b) end end
local UPD, FORCE, PAT, UB = 0, false, '', nil; local DT2, DT3 = f32(2 / 60.0), f32(0.05)
event.onmemoryexecute(function() UPD = UPD + 1 end, 0x8033DD04, 'c810_upd')
event.onmemoryexecute(function() if not FORCE then return end local v = 3
  if UB then local i = UPD - UB; if PAT:sub(i, i) == '2' then v = 2 end end
  memory.writefloat(DT, v == 2 and DT2 or DT3, true, D); memory.write_u32_be(DTVI, v, D) end, 0x8033DD9C, 'c810_dt')
local ok, err = xpcall(function()
  pcall(client.speedmode, 6400); pcall(client.SetSoundOn, false); pcall(client.invisibleemulation, true)
  if movie.isloaded() then movie.stop() end
  savestate.load(STATE_F); NB(4); local BASE = memorysavestate.savecorestate()
  W('before the final cancel: (%.6f, %.6f, %.6f) bits %d %d facing %.6f (%d)', f(POS), f(POS + 4), f(POS + 8), u(POS), u(POS + 8), f(YAW), u(YAW))
  for _, k in ipairs({ -1, 18, 19, 20, 21, 22, 23, 24 }) do
    memorysavestate.loadcorestate(BASE); local p = {}; for i = 1, 60 do p[i] = (i == k) and '2' or '3' end; PAT = table.concat(p); UB = nil; FORCE = true
    NB(20); UB = UPD; NB(2, { B = true, A = false })
    local ys, yp, below, land = {}, f(POS + 4), 0, nil
    for v = 1, 260 do st({ A = true }); if not land and (u(POS) ~= 0) and v == 2 then land = string.format('(%.7f, %.6f) bits %d %d', f(POS), f(POS + 8), u(POS), u(POS + 8)) end
      local y = f(POS + 4); if y ~= yp then if y < -30 then ys[#ys + 1] = string.format('%.2f', y) end; yp = y end
      if y < -114.5 then below = below + 1 else below = 0 end; if below >= 40 then break end end
    FORCE = false
    W('2-VI update at pattern index %d: %s   claw landed %s   end (%.3f, %.3f, %.3f) state %d   depths %s', k, below >= 40 and 'CLIP' or 'no clip', tostring(land), f(POS), f(POS + 4), f(POS + 8), u(STATE), table.concat(ys, ' ', 1, math.min(#ys, 12)))
  end
end, debug.traceback)
if not ok then W('ERROR %s', tostring(err)) end
W('DONE'); lg:close(); client.exit()
