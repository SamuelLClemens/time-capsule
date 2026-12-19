// B4-D5: the rate limiter fails closed on the auth group and open elsewhere; the export zip is a valid archive
// (every field the unzip tools read, CRC-32, UTF-8 names, empty archive, 3 files). No network, no live database.
// Run by scripts/test_api.py and CI.
import { rateLimit } from '../functions/_lib/ratelimit.js';
import { crc32, makeZip } from '../functions/_lib/zip.js';
import { makeDb } from './fake_d1.mjs';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };
const req = new Request('https://example.test/api/auth/login', { headers: { 'CF-Connecting-IP': '203.0.113.9' } });

// Rate limiter modes.
const broken = { DB: { prepare() { throw new Error('database down'); } } };
let res = await rateLimit(broken, req, 'auth');
check('auth: database error fails closed with 503 and Retry-After', res?.status === 503 && res.headers.get('Retry-After') === '30');
check('auth: the 503 body holds no detail', (await res.text()) === '{"error":"rate_limit_unavailable"}');
res = await rateLimit({}, req, 'auth');
check('auth: no database binding fails closed', res?.status === 503);
res = await rateLimit(broken, req, 'health');
check('health: database error fails open', res === null);
res = await rateLimit({}, req, 'health');
check('health: no database binding fails open', res === null);
const { sqlite, env } = makeDb();
sqlite.exec('DROP TABLE rate_limits');
res = await rateLimit(env, req, 'auth');
check('auth: missing rate_limits table fails closed', res?.status === 503);
const ok = makeDb();
check('auth: a working database lets the first call through', (await rateLimit(ok.env, req, 'auth')) === null);
for (let i = 0; i < 9; i += 1) await rateLimit(ok.env, req, 'auth');
check('auth: the 11th call is still 429', (await rateLimit(ok.env, req, 'auth'))?.status === 429);

// Zip structure, read back by hand the way an unzip tool does (end record, central directory, local headers).
const enc = new TextEncoder();
const files = [
  { name: 'README.txt', data: enc.encode('hello') },
  { name: 'stories/\u05e1\u05d9\u05e4\u05d5\u05e8.txt', data: enc.encode('\u05e9\u05dc\u05d5\u05dd world') },
  { name: 'empty.txt', data: new Uint8Array(0) },
];
const zip = makeZip(files, new Date(Date.UTC(2026, 11, 19, 10, 30, 0)));
const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
const eocd = zip.length - 22;
check('end record signature and 3 entries', dv.getUint32(eocd, true) === 0x06054b50 && dv.getUint16(eocd + 10, true) === 3);
let p = dv.getUint32(eocd + 16, true);
check('central directory ends exactly at the end record', dv.getUint32(eocd + 12, true) + p === eocd);
const dec = new TextDecoder('utf-8', { fatal: true });
for (const f of files) {
  const sig = dv.getUint32(p, true);
  const crc = dv.getUint32(p + 16, true);
  const size = dv.getUint32(p + 24, true);
  const nlen = dv.getUint16(p + 28, true);
  const lho = dv.getUint32(p + 42, true);
  const name = dec.decode(zip.subarray(p + 46, p + 46 + nlen));
  const lnlen = dv.getUint16(lho + 26, true);
  const start = lho + 30 + lnlen;
  const body = zip.subarray(start, start + size);
  check(`${f.name}: central entry, name and local header agree`, sig === 0x02014b50 && name === f.name && dv.getUint32(lho, true) === 0x04034b50);
  check(`${f.name}: stored bytes equal the input and the CRC-32 matches`, new TextDecoder().decode(body) === new TextDecoder().decode(f.data) && crc === crc32(body) && size === f.data.length);
  check(`${f.name}: UTF-8 flag set, method STORE`, (dv.getUint16(p + 8, true) & 0x0800) !== 0 && dv.getUint16(p + 10, true) === 0);
  p += 46 + nlen;
}
check('crc32 of "123456789" is cbf43926', crc32(enc.encode('123456789')) === 0xcbf43926);
const none = makeZip([]);
check('an empty archive is just the 22-byte end record', none.length === 22 && new DataView(none.buffer, none.byteOffset).getUint16(10, true) === 0);
process.exit(failed ? 1 : 0);
