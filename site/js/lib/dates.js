/** Dates of events: a person gives as much as they know, a year, a year and month, or a full day (YYYY, YYYY-MM, YYYY-MM-DD). */

/**
 * @typedef {Object} DateParts
 * @property {string} y  Four-digit year, or an empty string.
 * @property {string} m  Month 1 to 12 without padding, or an empty string when not known.
 * @property {string} d  Day 1 to 31 without padding, or an empty string when not known.
 */

/**
 * @param {string} date  YYYY, YYYY-MM or YYYY-MM-DD.
 * @returns {DateParts}
 */
export function splitDate(date) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(date);
  return { y: m ? m[1] : '', m: m && m[2] ? String(Number(m[2])) : '', d: m && m[3] ? String(Number(m[3])) : '' };
}

/**
 * Join the parts the person gave. A day without a month is dropped; a bad year gives null.
 * @param {DateParts} parts
 * @returns {string | null}  The date string, or null when the year is not a plausible four-digit year or the day does not exist.
 */
export function joinDate(parts) {
  const year = Number(parts.y);
  if (!/^\d{4}$/.test(parts.y.trim()) || year < 1800 || year > new Date().getFullYear() + 1) return null;
  if (!parts.m) return String(year);
  const month = Number(parts.m);
  const mm = String(month).padStart(2, '0');
  if (!parts.d) return `${year}-${mm}`;
  const day = Number(parts.d);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return `${year}-${mm}-${String(day).padStart(2, '0')}`;
}

/**
 * Which box of the date is wrong, so the message can name it and stand next to it.
 * @param {DateParts} parts
 * @returns {'year' | 'month' | 'day' | null}  The first wrong box, or null when the date is usable.
 */
export function dateProblem(parts) {
  const year = Number(parts.y);
  if (!/^\d{4}$/.test(parts.y.trim()) || year < 1800 || year > new Date().getFullYear() + 1) return 'year';
  if (!parts.m) return null;
  const month = Number(parts.m);
  if (!Number.isInteger(month) || month < 1 || month > 12) return 'month';
  if (!parts.d) return null;
  const day = Number(parts.d);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return !Number.isInteger(day) || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day ? 'day' : null;
}

/**
 * @param {Date} when  A moment.
 * @returns {string}  Its day as YYYY-MM-DD in the device's own time zone.
 */
export function dayOf(when) {
  return `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`;
}

/**
 * @returns {string}  Today as YYYY-MM-DD in the device's own time zone.
 */
export function today() {
  return dayOf(new Date());
}

/**
 * @param {string} date  YYYY, YYYY-MM or YYYY-MM-DD.
 * @param {string} lang  A language code.
 * @returns {string}  The date in words, with as much detail as it has, for example "21 July 1963", "July 1963" or "1963".
 */
export function formatDate(date, lang) {
  const { y, m, d } = splitDate(date);
  if (!y) return date;
  const when = new Date(Date.UTC(Number(y), m ? Number(m) - 1 : 0, d ? Number(d) : 1));
  /** @type {Intl.DateTimeFormatOptions} */
  const options = { timeZone: 'UTC', year: 'numeric' };
  if (m) options.month = 'long';
  if (d) options.day = 'numeric';
  try {
    return new Intl.DateTimeFormat(lang, options).format(when);
  } catch {
    return date;
  }
}

/**
 * @param {number} seconds  Seconds since 1970.
 * @param {string} lang  A language code.
 * @returns {string}  The moment in the device's time zone, for the version list.
 */
export function formatMoment(seconds, lang) {
  try {
    return new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(seconds * 1000));
  } catch {
    return new Date(seconds * 1000).toISOString();
  }
}

/**
 * @param {string} lang  A language code.
 * @returns {string[]}  The twelve month names, January first.
 */
export function monthNames(lang) {
  /** @type {string[]} */
  const names = [];
  for (let i = 0; i < 12; i += 1) {
    try {
      names.push(new Intl.DateTimeFormat(lang, { timeZone: 'UTC', month: 'long' }).format(new Date(Date.UTC(2000, i, 1))));
    } catch {
      names.push(String(i + 1));
    }
  }
  return names;
}

/**
 * @param {number} seconds  Seconds since 1970.
 * @param {string} lang  A language code.
 * @returns {string}  The time of day in the device's time zone, for example "14:32".
 */
export function formatTime(seconds, lang) {
  try {
    return new Intl.DateTimeFormat(lang, { timeStyle: 'short' }).format(new Date(seconds * 1000));
  } catch {
    return new Date(seconds * 1000).toISOString().slice(11, 16);
  }
}
