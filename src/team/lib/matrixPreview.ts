// Local preview fixtures for screenshots. These stay in the browser and are never written to the database.
import type { MatrixPerson, MatrixTask } from "./priorityMatrix";

export const PREVIEW_ME = "f977d22a-5f02-420d-8b78-669130029a4a";

export const previewPeople: MatrixPerson[] = [
  { id: PREVIEW_ME, display_name: "Michael Le", email: "michael@rhozeland.com", department: "operations" },
  { id: "8aa9d955-acb7-4588-894b-124ace3fe6eb", display_name: "Vanshika Khanna", email: "vanshika@rhozeland.com", department: "marketing" },
  { id: "381a1685-94fb-4168-b30a-d0b12bc59437", display_name: "Melissa Cortese", email: "melissa@rhozeland.com", department: "marketing" },
  { id: "0031edd3-b357-430a-9304-bd1c74b74a48", display_name: "Madiha", email: "madiha@rhozeland.com", department: "operations" },
];

const stamp = "2026-12-28T22:30:00Z";

function card(partial: Partial<MatrixTask> & Pick<MatrixTask, "id" | "title" | "urgent" | "important">): MatrixTask {
  return {
    owner_id: PREVIEW_ME,
    done: false,
    due_date: null,
    assigned_to: PREVIEW_ME,
    assigned_by: null,
    scope: "personal",
    department: null,
    release_id: null,
    created_at: stamp,
    huddle_id: "preview-huddle",
    huddle_origin: "new",
    completed_at: null,
    ...partial,
  };
}

export const previewTasks: MatrixTask[] = [
  card({ id: "p1", title: "Meet with Ezra and Curado on Salar and Nostalgia Mall, then resolve Kosal login issues", urgent: true, important: true, due_date: "2026-12-29" }),
  card({ id: "p2", title: "Discuss release packaging, 2027 performances, waitlist addition, and Melissa's content day ideas with Kosal", urgent: true, important: true, due_date: "2026-12-29", huddle_origin: "carried" }),
  card({ id: "p3", title: "Assist Melissa Cortese with TikTok account login if Vanshika's emails do not work", urgent: true, important: true, due_date: "2026-12-30" }),
  card({ id: "p4", title: "Forward Curado's pitch deck to Vanshika Khanna", urgent: true, important: true, huddle_origin: "carried" }),
  card({ id: "p5", title: "Discuss crowd performance content with Curado to prioritize live performance evidence for pitching", urgent: false, important: true }),
  card({ id: "p6", title: "Check status of the Nostalgia Mall game project for the Q1 Rhozeland event", urgent: false, important: true, huddle_origin: "carried" }),
  card({ id: "p7", title: "Follow up with Cena on current status and upcoming music events", urgent: false, important: true }),
  card({ id: "p8", title: "Consider the real-time AI coding content concept and discuss further with Melissa Cortese", urgent: false, important: false, huddle_origin: "carried" }),
  card({ id: "p9", title: "Send the Q1 venue shortlist to the huddle", urgent: true, important: true, done: true, completed_at: "2026-12-28T21:00:00Z", huddle_origin: "carried" }),
  card({
    id: "p10",
    owner_id: "381a1685-94fb-4168-b30a-d0b12bc59437",
    assigned_to: "381a1685-94fb-4168-b30a-d0b12bc59437",
    title: "Publish an SSR post on social media",
    urgent: true,
    important: true,
  }),
];

export const previewHuddle = {
  id: "preview-huddle",
  title: "Huddle recap",
  held_at: "2026-12-28T22:30:00Z",
  decisions: "Archive YouTube videos once live on the site. Keep Rhozeland brand separate from Curado's explicit AI music video. Source 3 to 5 January open mics. Target a Q1 networking mixer at a larger venue. Shift podcast to 10-minute max artist-vs-artist episodes.",
  notes_url: "https://docs.google.com/document/d/preview-huddle-notes",
};
