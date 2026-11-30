const H=require('./holdscan.js'); const x=Math.fround(-44.9949608), z=Math.fround(658.092285);
console.log('heights', H.heights(x,z).length);
for(const y0 of [-0.0869, -0.2477, -0.088,-0.248]) for(const k of [-1,19,20,21]) console.log(y0,k,JSON.stringify(H.run(x,z,y0,k)));
