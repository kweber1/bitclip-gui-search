const S=require('./sim810.js'); const BK=S.BK; const w=S.mkWorld(); const x=Math.fround(-44.9949608), z=Math.fround(658.092285);
let t=Date.now(); let r; for(let i=0;i<2000;i++){ r=BK.predict(w,[x,-41.2619,z],[x,-96.8869,z],{grounded:false,tracker:new BK.Tracker({mode:2}),hold_counter:0,height:80,radius:35}); } console.log('held',r.held,r.hits,(Date.now()-t)/2,'us');
t=Date.now(); for(let i=0;i<2000;i++){ r=BK.predict(w,[x+0.001,-41.2619,z],[x+0.001,-96.8869,z],{grounded:false,tracker:new BK.Tracker({mode:2}),hold_counter:0,height:80,radius:35}); } console.log('pop',r.held,r.hits,r.result,(Date.now()-t)/2,'us');
const H=require('./holdscan.js'); t=Date.now(); for(let i=0;i<300;i++) H.run(x,z,-0.088,20); console.log('run',(Date.now()-t)/0.3,'us');
