/** The server's current epoch time, kept behind a small boundary for UI consumers. */
export function currentTimeMs() {
  return Date.now();
}
