import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { SessionRow, TeiTier } from './lib/database.types';
import type { CalculatorId } from './lib/tei';

export type Tier = TeiTier;

export interface SessionDraft {
  sets: number | null;
  restSeconds: number | null;
  exertionPercent: number | null;
  cardioMinutes: number | null;
  // Premium-only variables. Each calculator reads only the ones it needs, so
  // these stay null for the Standard model.
  breakdowns: number | null;
  exercises: number | null;
  circuits: number | null;
  yogaMinutes: number | null;
  /** ISO timestamp for the session being logged. */
  date: string;
  /**
   * True once the user has picked `date` themselves. Until then it is only
   * when the draft was created, so saving stamps the save time instead.
   */
  dateChosen?: boolean;
  /**
   * Set when the draft is a saved session opened from Review for correction.
   * SAVE then updates that row instead of inserting a new one, and `tei` is
   * the saved score shown until the user re-calculates.
   */
  editing?: {
    id: string;
    tei: number;
    calculator: CalculatorId;
    /** The saved notes, shown by "Review Session Notes". */
    notesTitle?: string | null;
    notes?: string | null;
  };
}

/**
 * The last Calculate on the draft: which calculator, the inputs it scored (as
 * that calculator keys them) and the TEI. It is kept in the store rather than
 * in the calculator screen so the score survives the screen being rebuilt,
 * e.g. after Interpret Score; a calculator shows it only while its inputs
 * still match. `saved` stops a rebuilt screen offering SAVE again.
 */
export type Scored = { calculator: CalculatorId; inputs: string; tei: number; saved?: boolean };

/**
 * UI state that is not the signed-in user.
 *
 * The authenticated user and their profile live in `AuthProvider` (src/auth.tsx),
 * backed by Supabase. This store holds only the in-progress calculator draft
 * and the transient toast.
 */
interface Store {
  /** Tier chosen on the Account Type screen, before the account exists. */
  pendingTier: Tier;
  setPendingTier: (t: Tier) => void;
  /**
   * The Effective Ranges timeframe the user tapped (WEEKLY, MONTHLY, ...).
   * On Basic and above this is what the calculators' "% of Target" bar
   * measures against; on Elemental the screen is informational only.
   */
  targetRange: string | null;
  setTargetRange: (label: string | null) => void;
  session: SessionDraft;
  setSessionField: (
    field: keyof Omit<SessionDraft, 'date' | 'dateChosen' | 'editing'>,
    value: number | null,
  ) => void;
  setSessionDate: (iso: string) => void;
  /** The draft's last calculated score; dropped with the draft. */
  scored: Scored | null;
  setScored: (scored: Scored | null) => void;
  /** Open a saved session in its calculator for editing. */
  loadSession: (row: SessionRow) => void;
  resetSession: () => void;
  toast: string | null;
  showToast: (message: string) => void;
}

function emptySession(): SessionDraft {
  return {
    sets: null,
    restSeconds: null,
    exertionPercent: null,
    cardioMinutes: null,
    breakdowns: null,
    exercises: null,
    circuits: null,
    yogaMinutes: null,
    // A new session defaults to now; the user can change it on the calculator.
    date: new Date().toISOString(),
  };
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [pendingTier, setPendingTier] = useState<Tier>('elemental');
  const [targetRange, setTargetRange] = useState<string | null>(null);
  const [session, setSession] = useState<SessionDraft>(emptySession);
  const [scored, setScored] = useState<Scored | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const setSessionField = useCallback(
    (field: keyof Omit<SessionDraft, 'date' | 'dateChosen' | 'editing'>, value: number | null) => {
      setSession((s) => ({ ...s, [field]: value }));
    },
    [],
  );

  const setSessionDate = useCallback((iso: string) => {
    setSession((s) => ({ ...s, date: iso, dateChosen: true }));
  }, []);

  const loadSession = useCallback((row: SessionRow) => {
    setScored(null);
    setSession({
      sets: row.sets,
      restSeconds: row.rest_seconds,
      exertionPercent: row.exertion_percent,
      cardioMinutes: row.cardio_minutes,
      breakdowns: row.breakdowns,
      exercises: row.exercises,
      circuits: row.circuits,
      yogaMinutes: row.yoga_minutes,
      date: row.performed_at,
      // The saved timestamp is when the training happened; keep it on save.
      dateChosen: true,
      editing: {
        id: row.id,
        tei: Number(row.tei),
        calculator: row.calculator as CalculatorId,
        notesTitle: row.notes_title ?? null,
        notes: row.notes ?? null,
      },
    });
  }, []);

  const resetSession = useCallback(() => {
    setScored(null);
    setSession(emptySession());
  }, []);

  // Only the newest toast is shown, so the previous one's timer has to go
  // with it — otherwise it fires mid-life of its replacement and blanks it
  // early.
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => {
      toastTimer.current = null;
      setToast(null);
    }, 2600);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const value = useMemo(
    () => ({
      pendingTier,
      setPendingTier,
      targetRange,
      setTargetRange,
      session,
      setSessionField,
      setSessionDate,
      scored,
      setScored,
      loadSession,
      resetSession,
      toast,
      showToast,
    }),
    [
      pendingTier,
      targetRange,
      session,
      setSessionField,
      setSessionDate,
      scored,
      loadSession,
      resetSession,
      toast,
      showToast,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  const month = d.toLocaleString('en-US', { month: 'long' });
  const hours = d.getHours();
  const mins = d.getMinutes().toString().padStart(2, '0');
  const suffix = hours >= 12 ? 'pm' : 'am';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${month} ${d.getDate()}, ${d.getFullYear()} - ${h12}:${mins}${suffix}`;
}
