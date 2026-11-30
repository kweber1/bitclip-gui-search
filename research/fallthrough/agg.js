const fs=require('fs');let all=[];let pts=0,runs=0,maps=0;
for(const f of fs.readdirSync('out')){const d=JSON.parse(fs.readFileSync('out/'+f));maps++;pts+=d.points;runs+=d.runs;for(const h of d.hits)all.push(h)}
console.log('maps',maps,'points',pts,'runs',runs,'hit points',all.length);
const num=s=>+s.split('/')[0];
// group nearby points (same map, within 130) into spots
const groups=[];for(const h of all){let g=groups.find(g=>g.map===h.map&&Math.abs(g.y-h.y)<30&&g.pts.some(p=>Math.hypot(p.x-h.x,p.z-h.z)<130));if(!g){g={map:h.map,name:h.name,y:h.y,pts:[]};groups.push(g)}g.pts.push(h)}
const rows=groups.map(g=>{const b=g.pts.slice().sort((a,b)=>(num(b.w1_NTSC3)+num(b.w1_PAL2)+num(b.w2_NTSC3)+num(b.w2_PAL2))-(num(a.w1_NTSC3)+num(a.w1_PAL2)+num(a.w2_NTSC3)+num(a.w2_PAL2)))[0];
  const mx=k=>Math.max(...g.pts.map(p=>num(p[k])));const aft=new Set();for(const p of g.pts)for(const k of ['w1after_NTSC3','w1after_PAL2','w2after_NTSC3','w2after_PAL2'])for(const t of (p[k]||'').split(' ').filter(Boolean)){const m=t.match(/^(void|water|lands|back)/);}
  const af={};for(const p of g.pts)for(const k of ['w1after_NTSC3','w1after_PAL2','w2after_NTSC3','w2after_PAL2']){const s=p[k]||'';for(const m of s.matchAll(/(void|back up|water \d+ below|lands \d+ below):(\d+)/g)){const key=m[1].replace(/ \d+ below/,'');af[key]=(af[key]||0)+ +m[2];if(/lands/.test(m[1]))af._land=m[1]}}
  return {map:g.map,name:g.name,x:b.x,y:b.y,z:b.z,points:g.pts.length,riser_top:b.riser_top,src:b.src,w1_ntsc:mx('w1_NTSC3'),w1_pal:mx('w1_PAL2'),w2_ntsc:mx('w2_NTSC3'),w2_pal:mx('w2_PAL2'),after:Object.entries(af).filter(e=>e[0]!=='_land').map(e=>e[0]+' '+e[1]).join(', '),land:af._land||''}});
rows.sort((a,b)=>a.map.localeCompare(b.map)||a.x-b.x);
fs.writeFileSync('twoways-spots.json',JSON.stringify(rows));
const L=['map,name,x,y,z,points_in_spot,riser_top,riser_from,way1_640style_NTSC_of5,way1_640style_PAL_of5,way2_DoGstyle_NTSC_of7,way2_DoGstyle_PAL_of7,what_happens_after'];
for(const r of rows)L.push([r.map,r.name,r.x,r.y,r.z,r.points,r.riser_top,r.src.replace(/,/g,' '),r.w1_ntsc,r.w1_pal,r.w2_ntsc,r.w2_pal,(r.after+(r.land?' ('+r.land+')':'')).replace(/,/g,';')].join(','));
fs.writeFileSync('twoways-spots.csv',L.join('\n'));
console.log('spots',rows.length);const bm={};for(const r of rows){(bm[r.map+' '+r.name]=bm[r.map+' '+r.name]||[]).push(r)}
for(const k in bm){console.log('==',k,bm[k].length,'spots');for(const r of bm[k])console.log('  ',r.x,r.y,r.z,'pts',r.points,'top',r.riser_top,r.src.slice(0,22),'| w1',r.w1_ntsc,r.w1_pal,'| w2',r.w2_ntsc,r.w2_pal,'|',r.after,r.land)}
