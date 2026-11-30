// Claude 2026-11-29: write the simulator's frame-by-frame input script (pre-script up to the first swim-down row) and its start state, for the NTSC emulator check.
const fs=require('fs');const SIM=require('./sim76.js');const [tr,live,d,Fn,out,js]=process.argv.slice(2);const o=js?JSON.parse(js):{};
SIM.worlds();const st=SIM.startFromTrace(tr);const rows=SIM.liveRows(live);
const sc=SIM.preScript(d,+Fn,{settle:o.settle??340,settle2:o.settle2??340,zoom:o.zoom,camkey:o.camkey,settle3:o.settle3,zoom2:o.zoom2,camkey2:o.camkey2,dive:o.dive},rows);
const MAP={A:'A',B:'B',Z:'Z',Start:'Start',L:'L',R:'R',Cu:'C Up',Cd:'C Down',Cl:'C Left',Cr:'C Right'};
const L=sc.frames.map(f=>[f[0],f[1],Object.keys(f[2]).filter(k=>f[2][k]).map(k=>MAP[k]).join('|')].join(','));
fs.writeFileSync(out,['start,'+st.pos.join(',')+','+st.yaw+','+st.yawI+','+st.phaseRow,'f0,'+sc.f0+',nPre,'+sc.nPre].concat(L).join('\n')+'\n');console.log('frames',L.length,'f0',sc.f0,'start',st.pos,st.yaw,st.yawI,'state',st.state.toString(16),'vel',st.vel);
