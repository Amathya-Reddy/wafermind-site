// Shared cut points keep the CSS host, camera, model, and audio in sync.
export const ORBIT_END=.055;
export const DOCK=.69;
const samplePhase=t=>DOCK+(1-DOCK)*t;
export function cuePlan(id,replay=false){
  const contact=id==='quartzreach'?[.43,'rim']:id==='signal-range'?[.681,'probe']:null;
  if(replay)return contact?[contact,[.98,'open']]:[[.98,'open']];
  return [[.16,'travel'],...(contact?[[samplePhase(contact[0]),contact[1]]]:[]),[.98,'open']];
}
export function advanceCues(fired,plan,previous,next,play){
  for(const [at,kind] of plan){
    // Rearm on crossing the lower edge, not on any particular scroll delta.
    if(next<at-.035){fired.delete(kind);continue;}
    if(previous<at&&next>=at&&!fired.has(kind)){
      fired.add(kind);
      play(kind,next-at);
    }
  }
}

// A bounded camera move in base planet radii. No accumulating rotation
// while aiming at a branch, so scrubbing back always recovers the globe.
export function approachOffset(progress,seconds){
  const weight=Math.max(0,Math.min(1,progress/.155));
  const blend=weight*weight*(3-2*weight);
  const t=seconds*.48;
  return {
    x:blend*(.075*Math.sin(t)+.023*Math.sin(1.84*t)),
    y:blend*.055*Math.sin(1.29*t),
    scale:1+blend*.014*Math.sin(1.53*t)
  };
}
