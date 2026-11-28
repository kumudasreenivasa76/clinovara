/**
 * Demo clinic and new-clinic defaults, by market. seed.in.js is the India edition, seed.us.js the US edition;
 * CLINOVARA_REGION (see region.js) picks one. Both export the same functions.
 */
import * as IN from './seed.in.js';
import * as US from './seed.us.js';
import { IS_US } from './region.js';
import { useTimezone } from './lib.js';

const R = IS_US ? US : IN;
export const defaultSettings = (...a) => R.defaultSettings(...a);
// The demo is written as clinic wall-clock times ("09:00 today"), so build it in the clinic's zone, not the server's
// (on a fresh start the registry seeds before any request has set the zone).
export const buildSeed = (...a) => { useTimezone(R.defaultSettings().locale?.timezone); return R.buildSeed(...a); };
export const defaultHolidays = (...a) => R.defaultHolidays(...a);
export const blankSettings = (...a) => R.blankSettings(...a);
export const buildBlank = (...a) => R.buildBlank(...a);
export const VISIT_TYPE_PRESETS = R.VISIT_TYPE_PRESETS;
