const smooth=t=>t*t*(3-2*t);
export const step=(a,b,t)=>smooth(Math.max(0,Math.min(1,(t-a)/(b-a))));
export const duration=7.6;
export function transferPose(t,pickup){
  const descent=step(1.28,3.26,t),returning=step(5.5,7.09,t);
  const transit=step(3.68,5.12,t);
  const beam=step(3.24,3.65,t)*(1-step(5.13,5.47,t));
  const phase=t<.84?'Approaching satellite':t<1.56?'Lander deployed':t<3.26?'Surface approach':
    t<5.4?(pickup?'Beaming aboard':'Beaming down'):t<7.06?'Returning to satellite':'Lander docked';
  return {t,pickup,descent,returning,beam,phase,
    height:pickup?transit:1-transit,
    progress:descent*(pickup?1-returning:1),
    done:t>=duration};
}
