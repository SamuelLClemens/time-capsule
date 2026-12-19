/** The be4now mark: an open book with the sun rising clear above it. Shapes only; colours come from CSS classes
 * (tokens). The static icons in site/icons/ are drawn from the same shapes. */

/** @typedef {[string, Record<string, string>]} Shape  An SVG tag name and its attributes. */

/** The logo: the masthead beside the name. @type {{ viewBox: string, shapes: Shape[] }} */
export const LOGO = { viewBox: '3 3 94 94', shapes: [
  ['circle', {'class': 'mark-sun', 'cx': '50', 'cy': '23', 'r': '16'}],
  ['path', {'class': 'mark-page-1', 'd': 'M8 47C22 45 36 47 47 53V64C36 58 22 56 8 58Z'}],
  ['path', {'class': 'mark-page-1', 'd': 'M92 47C78 45 64 47 53 53V64C64 58 78 56 92 58Z'}],
  ['path', {'class': 'mark-page-2', 'd': 'M8 60.5C22 58.5 36 60.5 47 66.5V77.5C36 71.5 22 69.5 8 71.5Z'}],
  ['path', {'class': 'mark-page-2', 'd': 'M92 60.5C78 58.5 64 60.5 53 66.5V77.5C64 71.5 78 69.5 92 71.5Z'}],
  ['path', {'class': 'mark-page-3', 'd': 'M8 74C22 72 36 74 47 80V91C36 85 22 83 8 85Z'}],
  ['path', {'class': 'mark-page-3', 'd': 'M92 74C78 72 64 74 53 80V91C64 85 78 83 92 85Z'}],
] };

/** The picture on the main "Tell a story" button: the logo with four-point stars around it. @type {{ viewBox: string, shapes: Shape[] }} */
export const HOME_ART = { viewBox: '-4 -4 108 108', shapes: [
  ['circle', {'class': 'mark-sun', 'cx': '50', 'cy': '23', 'r': '16'}],
  ['path', {'class': 'mark-page-1', 'd': 'M8 47C22 45 36 47 47 53V64C36 58 22 56 8 58Z'}],
  ['path', {'class': 'mark-page-1', 'd': 'M92 47C78 45 64 47 53 53V64C64 58 78 56 92 58Z'}],
  ['path', {'class': 'mark-page-2', 'd': 'M8 60.5C22 58.5 36 60.5 47 66.5V77.5C36 71.5 22 69.5 8 71.5Z'}],
  ['path', {'class': 'mark-page-2', 'd': 'M92 60.5C78 58.5 64 60.5 53 66.5V77.5C64 71.5 78 69.5 92 71.5Z'}],
  ['path', {'class': 'mark-page-3', 'd': 'M8 74C22 72 36 74 47 80V91C36 85 22 83 8 85Z'}],
  ['path', {'class': 'mark-page-3', 'd': 'M92 74C78 72 64 74 53 80V91C64 85 78 83 92 85Z'}],
  ['path', {'class': 'mark-star', 'd': 'M6 24Q6 30 12 30Q6 30 6 36Q6 30 0 30Q6 30 6 24Z'}],
  ['path', {'class': 'mark-star', 'd': 'M94 24Q94 30 100 30Q94 30 94 36Q94 30 88 30Q94 30 94 24Z'}],
  ['path', {'class': 'mark-star', 'd': 'M16 5Q16 9 20 9Q16 9 16 13Q16 9 12 9Q16 9 16 5Z'}],
  ['path', {'class': 'mark-star', 'd': 'M84 5Q84 9 88 9Q84 9 84 13Q84 9 80 9Q84 9 84 5Z'}],
] };
