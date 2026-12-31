// Backend copy of DESCRIPTION_MAX in src/lib/description-limit.ts: functions cannot import from src/.
export const DESCRIPTION_MAX = 4000;

// The create page joins making and description with two newlines for release-brief.
export const DESCRIPTION_SEED_MAX = DESCRIPTION_MAX * 2 + 2;
