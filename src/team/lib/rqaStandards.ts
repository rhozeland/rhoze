// The 12 RQA standards the team rotates through, one per weekly huddle.
export type RqaStandard = {
  number: number;
  title: string;
  standard: string;
  tryThis: string;
};

export const RQA_TAGLINE = "Small things make big things.";

export const RQA_STANDARDS: RqaStandard[] = [
  { number: 1, title: "The 1-Hour Hello", standard: "Every new DM, email or comment gets a warm, human reply, or an honest ETA, within one working hour.", tryThis: "Check the DMs and inbox at the top of every hour you're not on set, and reply by name." },
  { number: 2, title: "Do It for Them", standard: "In every new conversation, take one task off the client's plate: find their files, pull their logo, gather references.", tryThis: "Before you reply to a new inquiry, spend 5 minutes finding one thing they'd otherwise have to send you." },
  { number: 3, title: "Ask Before You Pitch", standard: "Ask at least two discovery questions before quoting or suggesting ideas.", tryThis: "In your next client chat, ask \"What does a win look like for you?\" before you suggest anything." },
  { number: 4, title: "Confirm in Writing", standard: "Send a personalized confirmation 72 hours before every session: time, place, crew, shot list and what to bring.", tryThis: "Look at the next 3 days of the calendar and make sure every session has its confirmation sent." },
  { number: 5, title: "Set Ready at Call Time", standard: "Lights, gear and space are ready before the client walks in, and they are greeted by name within 30 seconds.", tryThis: "Arrive 20 minutes before call time and do a final walk-through as if you were the client." },
  { number: 6, title: "The Shot List Is Sacred", standard: "A shared shot list or run-of-show, checked off by wrap, with live check-ins along the way.", tryThis: "Review the shot list with the client in the first 5 minutes and tick items off where they can see." },
  { number: 7, title: "Name, Not \"Hey\"", standard: "Use the client's name and their brand's name naturally, and remember one personal detail.", tryThis: "After your next client chat, add one personal note to the project notes." },
  { number: 8, title: "Dressed for the Set", standard: "Clean, practical, on-brand clothing and fresh grooming on every shoot and client day.", tryThis: "Lay out tomorrow's set outfit tonight and keep a backup tee in your bag." },
  { number: 9, title: "Clean Space, Cared-for Gear", standard: "Reset the space before and after; charge, clean, case and log gear after every session.", tryThis: "Do a 5-minute reset at the end of the day and put every battery on charge." },
  { number: 10, title: "Digital Hygiene", standard: "Same-day file naming, two backups before you leave, inbox and DMs triaged by end of day.", tryThis: "Rename and back up today's files before you close your laptop." },
  { number: 11, title: "Deliver Like a Gift", standard: "On time, itemized, beautifully presented and digital-first.", tryThis: "Add a cover image and a short \"how to use these\" note to your next delivery." },
  { number: 12, title: "Close the Loop", standard: "Ask how it went, follow up on results one to two weeks after delivery, and invite them back with a specific idea.", tryThis: "Message one client from the past month and ask how the content landed." },
];

// Look up the stored number. Unknown values stay hidden instead of inventing a standard.
export function rqaStandard(value: number | null | undefined) {
  return RQA_STANDARDS.find((row) => row.number === value) ?? null;
}

export function rqaNumberLabel(value: number) {
  return `${String(value).padStart(2, "0")} of 12`;
}

// After 12 the next huddle wraps back to 01.
export function nextRqaStandard(previous: number | null | undefined) {
  if (!previous || previous < 1 || previous > 12) return 1;
  return previous === 12 ? 1 : previous + 1;
}
