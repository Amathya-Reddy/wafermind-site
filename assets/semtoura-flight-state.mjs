// Shared cut points keep the CSS host, camera, model, and audio in sync.
export const ORBIT_END=.055;
export const DOCK=.69;
const APPROACH_SCROLL=.955;
// Dock when the in-flow exhibit has almost reached the viewport, not at 69%
// of the document distance. The last scroll strokes still animate the specimen.
export function phaseFromScroll(ratio){
  const t=Math.max(0,Math.min(1,ratio));
  return t<=APPROACH_SCROLL
    ? t/APPROACH_SCROLL*DOCK
    : DOCK+(1-DOCK)*(t-APPROACH_SCROLL)/(1-APPROACH_SCROLL);
}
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
