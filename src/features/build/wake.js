// A single unauthenticated health request can overlap scale-from-zero with editing.
// No draft, token, job submission, heartbeat loop or automatic job retry.
export function createWake(request, endpoint, now=Date.now) {
  let next=-Infinity, flight
  return function wake(){
    if(flight||now()<next)return flight
    next=now()+120000
    flight=Promise.resolve().then(()=>request(endpoint+'/health',{
      method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      redirect:'error',signal:AbortSignal.timeout(45000)
    })).then(r=>{if(!r.ok)throw Error('API unavailable')})
      .catch(()=>{next=now()+15000}).finally(()=>{flight=undefined})
    return flight
  }
}
