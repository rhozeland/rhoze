// The walkable house lives on the Bunny host. Intro is a query flag, not a second app.
export const PLAY_ORIGIN = "https://rhozeland-play.b-cdn.net/";

export const TOUCH_HINT = "Drag the joystick to walk. Swipe to look. Tap people to talk.";
export const DESKTOP_HINT = "WASD to walk. Drag to look. Click people to talk.";

/** Build the iframe address. Enter stays in the hall. Fly-in asks the game for the Toronto intro. */
export function playSrc(intro: boolean): string {
  return intro ? `${PLAY_ORIGIN}?intro=1` : PLAY_ORIGIN;
}

/** Phones and tablets get the joystick line. A mouse gets WASD. */
export function isTouchPlay(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(pointer: coarse)").matches) return true;
  return navigator.maxTouchPoints > 0 && !!window.matchMedia?.("(hover: none)").matches;
}

export function playHint(touch = isTouchPlay()): string {
  return touch ? TOUCH_HINT : DESKTOP_HINT;
}
