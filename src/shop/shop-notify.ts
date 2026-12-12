import { z } from "zod";
/** Notify-me email rule, checked before the request is sent; the server applies its own check again. */
export const notifyEmail = z.string().trim().toLowerCase().max(254, "Use a shorter email address.").email("Enter a valid email address.");
/** Marks a waitlist entry as a shop drop request (stored in the existing project line). */
export const NOTIFY_LINE = "Shop Drop 01: notify me";
