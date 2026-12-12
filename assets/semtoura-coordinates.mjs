// One stable constellation per expedition. Rejection sampling prevents
// overlapping stops and avoids an artificial row of sites along the equator.
const radians=Math.PI/180;
function sequence(id,seed){
  for(const letter of id) seed=Math.imul(seed^letter.charCodeAt(0),16777619);
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

export function coordinates(locations,seed=7364){
  const result=[];
  for(const loc of locations){
    const random=sequence(loc.id,seed);
    let best=null,clearance=-1;
    for(let attempt=0;attempt<160;attempt++){
      const lat=Math.asin((2*random()-1)*Math.sin(59*radians));
      const lon=(2*random()-1)*Math.PI;
      const dot=([a,b])=>Math.sin(a)*Math.sin(lat)+Math.cos(a)*Math.cos(lat)*Math.cos(lon-b);
      const gap=1-Math.max(-1,...result.map(dot));
      if(gap>clearance){best=[lat,lon];clearance=gap;}
      if(gap>=1-Math.cos(42*radians))break;
    }
    result.push(best);
  }
  return result;
}
