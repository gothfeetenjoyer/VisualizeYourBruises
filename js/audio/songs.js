// How the ear listens to trap, rap and songs: tables of its own, and how sure it must be of each sound (kick, bass, melody, hats, snare).
// The code is the hardtek ear's (net.js, ear.js); nothing here touches what that one hears.
import * as tables from './songs-tables.js';
export const how = { tables, SURE: [0, .7, .65, .45, .75], KICK: [.9, .8, .7, .6, .5], usual: 130 };
