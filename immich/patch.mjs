// US photos: town from nearest.town's logic (Census boundaries, then nearest center).
// Everything else, and any failure: Immich's built-in answer.
const MAX_DISTANCE_M = 25_000; // same cutoff Immich uses, for points outside any town
const STATES = Object.fromEntries(
  ('AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|DC:District of Columbia|' +
   'FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|' +
   'MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|' +
   'NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|' +
   'PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|' +
   'WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming').split('|').map((s) => s.split(':')));

let modulePromise; // loaded on first US lookup, so idle processes don't pay for the data

/** Takes Immich's own { country, state, city } and returns the improved version. */
export async function improve(point, original) {
  if (original?.country !== 'United States') return original;
  modulePromise ??= import('../api/nearest.mjs').then((m) => {
    console.log(`[nearest-town] loaded ${m.dataInfo.count} places, ${m.dataInfo.boundaries} boundaries`);
    return m;
  });
  const { nearest } = await modulePromise;
  const { town, inside, distance } = nearest(point.latitude, point.longitude);
  const state = STATES[town.state];
  if (!state || (!inside && distance.meters > MAX_DISTANCE_M)) return original;
  return { ...original, state, city: town.name };
}

export function install(MapRepository) {
  const builtin = MapRepository.prototype.reverseGeocode;
  if (typeof builtin !== 'function') {
    console.error('[nearest-town] reverseGeocode() not found; Immich changed, patch is inactive');
    return;
  }
  MapRepository.prototype.reverseGeocode = async function (point) {
    const original = await builtin.call(this, point);
    try {
      return await improve(point, original);
    } catch (error) {
      console.error('[nearest-town] lookup failed; using built-in result:', error);
      return original;
    }
  };
}
