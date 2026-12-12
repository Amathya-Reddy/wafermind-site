// Email/password accounts use the Firebase Auth profile for the satellite.
// Keep the Firestore lesson document limited to completion flags.
export const defaultShip='Aster';
export function shipName(value){
  return String(value??'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
    .replace(/\s+/gu,' ').trim().slice(0,24).replace(/[\ud800-\udbff]$/,'');
}
