// Unit test of site/js/lib/voice.js and speak.js (slice 8): the pure logic and the dictation session against a
// fake recognition engine. No network, no microphone.
import { canDictate, createDictation, joinSpoken, speechLocale } from '../site/js/lib/voice.js';
import { canSpeak, pickVoice, pieces, speak, stopSpeaking } from '../site/js/lib/speak.js';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

check('locale: en and he get a region, an unknown code passes through', speechLocale('en') === 'en-US' && speechLocale('he') === 'he-IL' && speechLocale('xx') === 'xx');
check('join: empty box takes the words trimmed', joinSpoken('', '  hello ') === 'hello');
check('join: one space between, none doubled', joinSpoken('Hi', 'there') === 'Hi there' && joinSpoken('Hi ', 'there') === 'Hi there' && joinSpoken('Hi\n', 'there') === 'Hi\nthere');
check('join: blank words change nothing', joinSpoken('Hi', '   ') === 'Hi');
check('pieces: short text is one piece, empty is none', pieces('One. Two.').length === 1 && pieces('  ').length === 0);
const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
const parts = pieces(long);
check('pieces: long text splits on sentences, loses no words', parts.length > 1 && parts.every((p) => p.length <= 230) && parts.join(' ') === long);
check('pieces: Hebrew and question marks split', pieces('מה שלומך? אני בסדר.').length === 1 && pieces('א'.repeat(150) + '? ' + 'ב'.repeat(150) + '.').length === 2);
const voices = [{ lang: 'en-GB', localService: false }, { lang: 'en_US', localService: true }, { lang: 'he-IL', localService: false }];
check('voice: prefers a device voice of the language', pickVoice(voices, 'en') === voices[1] && pickVoice(voices, 'he') === voices[2] && pickVoice(voices, 'fr') === null);
check('no speech in the environment is reported', !canDictate({}) && !canSpeak({}));

// A fake engine that tests drive by hand.
const made = [];
class Fake {
  constructor() { made.push(this); this.started = false; }
  start() { this.started = true; if (Fake.refuse) throw new Error('no'); }
  stop() { this.started = false; setTimeout(() => this.onend?.(), 0); }
  say(items) { this.onresult({ resultIndex: 0, results: items.map(([text, isFinal]) => Object.assign([{ transcript: text }], { isFinal })) }); }
}
const win = { SpeechRecognition: Fake };
const log = { final: [], interim: [], state: [], err: [] };
const handlers = { onFinal: (t) => log.final.push(t), onInterim: (t) => log.interim.push(t), onState: (s) => log.state.push(s), onError: (k) => log.err.push(k) };
check('dictate: a browser with recognition is detected', canDictate(win));
const d = createDictation('he', handlers, win);
d.start();
check('dictate: starts, in the page language, continuous', d.active() && made[0].started && made[0].lang === 'he-IL' && made[0].continuous && log.state.join() === 'true');
made[0].say([['hello ', true], ['wor', false]]);
check('dictate: final words are delivered and interim words shown', log.final.join('|') === 'hello ' && log.interim.at(-1) === 'wor');
await new Promise((r) => setTimeout(r, 450));
made[0].onerror({ error: 'no-speech' });
made[0].onend();
check('silence: the browser ending the round starts listening again, no stop, no error', d.active() && made.length === 2 && made[1].started && !log.err.length);
d.stop();
await new Promise((r) => setTimeout(r, 20));
check('Done: stops, reports not listening, does not restart', !d.active() && log.state.at(-1) === false && made.length === 2);
const d2 = createDictation('en', handlers, win);
d2.start();
made.at(-1).onerror({ error: 'not-allowed' });
check('denied: stops once and says denied', !d2.active() && log.err.at(-1) === 'denied' && log.err.length === 1);
const d3 = createDictation('en', handlers, win);
d3.start();
for (let i = 0; i < 8 && d3.active(); i += 1) made.at(-1).onend();
check('a browser that ends at once again and again is stopped as failed', !d3.active() && log.err.at(-1) === 'failed');
Fake.refuse = true;
const before = log.err.length;
createDictation('en', handlers, win).start();
check('a browser that refuses to start reports failed', log.err.length === before + 1 && log.err.at(-1) === 'failed');

// Read aloud with a fake synthesis.
const said = [];
const synth = {
  getVoices: () => voices,
  speak: (u) => { said.push(u); setTimeout(() => u.onend?.(), 0); },
  cancel: () => { said.push('cancel'); },
};
class Utter { constructor(text) { this.text = text; } }
const sw = { speechSynthesis: synth, SpeechSynthesisUtterance: Utter };
let ended = 0;
check('speak: nothing to read returns false', speak('  ', 'en', () => {}, sw) === false && speak('Hi.', 'en', () => {}, {}) === false);
speak(long, 'en', () => { ended += 1; }, sw);
await new Promise((r) => setTimeout(r, 60));
const spoken = said.filter((x) => x !== 'cancel');
check('speak: every piece is spoken in order, then onEnd once', spoken.length === parts.length && spoken.map((u) => u.text).join(' ') === long && ended === 1);
check('speak: the device voice for the language is used', spoken[0].voice === voices[1] && spoken[0].lang === 'en_US');
said.length = 0; ended = 0;
speak(long, 'en', () => { ended += 1; }, sw);
stopSpeaking(sw);
await new Promise((r) => setTimeout(r, 60));
check('stop: no further piece is spoken after a stop', said.filter((x) => x !== 'cancel').length <= 1);
process.exit(failed ? 1 : 0);
