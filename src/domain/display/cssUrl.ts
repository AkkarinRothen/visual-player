/**
 * Builds a quoted CSS url(). Quotes are required because inline SVG data URLs
 * (such as the demo maps) contain parentheses, which make an unquoted url()
 * invalid and leave the background empty.
 */
export const toCssUrl = (url: string | null | undefined): string =>
  url ? `url("${url.replace(/["\\\n\r]/g, (char) => encodeURIComponent(char))}")` : 'none';
