// the second ear, on the audio thread: loaded only when its mode is chosen
import { Hearing } from './ear-worklet.js';
import { how } from './songs.js';
registerProcessor('ear-songs', class extends Hearing { constructor(options) { super(options, how); } });
