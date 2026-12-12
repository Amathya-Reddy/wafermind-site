import { locations } from './cemtoura-data.js';

export const legacyKey = 'wafermind.cemtoura.v1';
const prefix = legacyKey + '.flag.';
const lp = (id, n) => id + '_l' + n;
const cp = id => id + '_clear';
export const progressKeys = locations.flatMap(l => [...l.lessons.map((_, i) => lp(l.id,i)), cp(l.id)]);
export function cleanFlags(candidate) {
  return Object.fromEntries(progressKeys
    .filter(key => candidate && Object.hasOwn(candidate,key) && candidate[key] === true)
    .map(key => [key,true]));
}
export function describeProgress(flags) {
  const result = {lessons:{}, cleared:[]};
  for (const stop of locations) {
    const seen = stop.lessons.flatMap((_,i) => flags[lp(stop.id,i)] ? [i] : []);
    if (seen.length) result.lessons[stop.id] = seen;
    if (seen.length !== stop.lessons.length || !flags[cp(stop.id)]) continue;
    result.cleared.push(stop.id);
  }
  return result;
}
function legacyFlags(raw) {
  let input;
  try { input = JSON.parse(raw || '{}') || {}; } catch { return {}; }
  const flags = {};
  for (const stop of locations) {
    const candidates = Array.isArray(input.lessons?.[stop.id]) ? input.lessons[stop.id] : [];
    stop.lessons.forEach((_,i) => { if (candidates.includes(i)) flags[lp(stop.id,i)] = true; });
    if (!stop.lessons.every((_,i) => flags[lp(stop.id,i)]) ||
      !Array.isArray(input.cleared) || !input.cleared.includes(stop.id)) continue;
    flags[cp(stop.id)] = true;
  }
  return flags;
}

/* Each durable write adds a single completion key, so tabs cannot erase
   each other's completions. A guest uses a different namespace from a UID. */
export function createProgress({ storage, events, allowGuest = true, onChange = () => {} } = {}) {
  const uidScope = uid => uid ? 'account.' + encodeURIComponent(uid) : 'guest';
  let uid = null, persistent = true;
  const memory = new Map();
  const cache = who => {
    const scope = uidScope(who);
    if (!memory.has(scope)) memory.set(scope,{});
    return memory.get(scope);
  };
  const keyPrefix = who => prefix + uidScope(who) + '.';
  function put(who, additions) {
    if (!who && !allowGuest) return false;
    let changed = false;
    const target = cache(who);
    for(const key of Object.keys(cleanFlags(additions))) {
      if (target[key]) continue;
      changed = true;
      target[key] = true;
      try { storage().setItem(keyPrefix(who)+key,'1'); }
      catch { persistent = false; }
    }
    return changed;
  }
  function read(who) {
    if (!who && !allowGuest) return false;
    const target = cache(who);
    let changed = false;
    try {
      const s = storage();
      for (const key of progressKeys) {
        if (!target[key] && s.getItem(keyPrefix(who)+key) === '1') {
          target[key] = true; changed = true;
        }
      }
      if (!who) changed = put(null,legacyFlags(s.getItem(legacyKey))) || changed;
    } catch { persistent = false; }
    return changed;
  }
  function reconcile() {
    const before = persistent;
    if (read(uid) || persistent !== before) onChange();
  }
  function onStorage(e) {
    if (!allowGuest) {
      if (uid && (e.key === null || e.key?.startsWith(keyPrefix(uid)))) reconcile();
      return;
    }
    if (e.key === legacyKey) {
      // Capture the event payload before a still-open old tab can replace it.
      const changed = put(null,legacyFlags(e.newValue));
      if (changed) onChange();
      reconcile();
    } else if (e.key === null || e.key.startsWith(keyPrefix(uid))) reconcile();
    else if (uid && e.key.startsWith(keyPrefix(null)) && read(null)) onChange();
  }
  function onPageShow() { reconcile(); }
  read(null);
  events?.addEventListener('storage',onStorage);
  events?.addEventListener('pageshow',onPageShow);

  return {
    get uid() { return uid; },
    get persistent() { return persistent; },
    state() { return describeProgress(cache(uid)); },
    flags() { return {...cache(uid)}; },
    guestFlags() { read(null); return {...cache(null)}; },
    switchUser(next) {
      if (next === uid) return;
      uid = next; read(uid); onChange();
    },
    merge(flags) { if (put(uid,flags)) onChange(); },
    log(id,i) { if (put(uid,{[lp(id,i)]:true})) onChange(); },
    clear(id) { if (put(uid,{[cp(id)]:true})) onChange(); },
    dispose() {
      events?.removeEventListener('storage',onStorage);
      events?.removeEventListener('pageshow',onPageShow);
    }
  };
}
