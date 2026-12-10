// Pure helpers for a session's optional notes (Ken's Dec 2026 edits). Kept out
// of sessions.ts so screens can use them while tests mock the data calls.

/** A session's optional notes. Blank values are stored as null. */
export interface SessionNotes {
  title: string | null;
  notes: string | null;
}

export const NOTES_LIMITS = { title: 80, notes: 2000 } as const;

/** Trim the notes and turn blanks into null, so "no notes" has one shape. */
export function cleanNotes(input: { title?: string | null; notes?: string | null } | null | undefined): SessionNotes {
  const title = input?.title?.trim() ?? '';
  const notes = input?.notes?.trim() ?? '';
  return {
    title: title ? title.slice(0, NOTES_LIMITS.title) : null,
    notes: notes ? notes.slice(0, NOTES_LIMITS.notes) : null,
  };
}

/** True when the notes hold anything at all. */
export function hasNotes(n: { title?: string | null; notes?: string | null } | null | undefined): boolean {
  const c = cleanNotes(n);
  return c.title !== null || c.notes !== null;
}

