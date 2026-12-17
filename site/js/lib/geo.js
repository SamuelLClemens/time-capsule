/**
 * The person's place, only when they have said yes. The choice is kept on this device ("tc.place") and is off
 * until they turn it on. A reading is taken once, after a tap on "Now" (never in the background, never as a
 * watch), so there is no prompt out of the blue and no trail of positions. With the choice off, or when the
 * browser refuses, nothing is read and no coordinates exist to send.
 */

const KEY = 'tc.place';

/**
 * @returns {boolean}  True when the person turned the place on for their notes on this device.
 */
export function placeOn() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {boolean} on  The person's choice.
 * @returns {void}
 */
export function setPlaceOn(on) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the choice lasts only until the screen is drawn again, which errs on the side of "off" */
  }
}

/**
 * One reading of where the device is. Call it only from a tap. The device's own 20 seconds start only once the person
 * has answered its permission question, so a question left open ends here after a minute, without a place.
 * @returns {Promise<{ lat: number, lng: number } | null>}  The place, or null when it is not available or refused.
 */
export function currentPlace() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { resolve(null); return; }
    setTimeout(() => resolve(null), 60000);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 0, timeout: 20000 },
    );
  });
}
