/* The orbital view does not download any specimen code. Modules are shared by their stops. */
const early = new Set(['junction-mesa','circuit-harbor','layout-citadel','lensspire','waferworks']);
const late = new Set(['stackbridge','signal-range','stressforge','memory-delta','port-silicon']);
const cache = new Map();

function once(key, load) {
  if (cache.has(key)) return cache.get(key);
  const pending = load().catch(error => { cache.delete(key); throw error; });
  cache.set(key,pending);
  return pending;
}

export async function loadEncounter(id) {
  let builder;
  if (id==='quartzreach') {
    const mod = await once('quartz',()=>import('./semtoura-model-quartz.js?v=audit1'));
    builder = mod.buildQuartzreach;
  } else if (early.has(id)) {
    const mod = await once('early',()=>import('./semtoura-models-a.js?v=audit1'));
    builder = mod.builders[id];
  } else if (late.has(id)) {
    const mod = await once('late',()=>import('./semtoura-models-b.js'));
    builder = mod.builders[id];
  }
  if(typeof builder!=='function')throw new Error('No specimen builder for '+id);
  return builder;
}
