// The walkable house lives on the Bunny host. Intro is a query flag, not a second app.
export const PLAY_ORIGIN = "https://rhozeland-play.b-cdn.net/";

/** Build the iframe address. Enter stays in the hall. Fly-in asks the game for the Toronto intro. */
export function playSrc(intro: boolean): string {
  return intro ? `${PLAY_ORIGIN}?intro=1` : PLAY_ORIGIN;
}
