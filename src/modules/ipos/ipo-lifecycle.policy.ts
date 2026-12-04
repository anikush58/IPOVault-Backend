import { IpoChangeType, IpoStatus, Prisma } from '@prisma/client';

/**
 * Authoritative status hierarchy ranks to strictly enforce monotonic forward progression.
 */
export const IPO_STATUS_ORDER: Record<IpoStatus, number> = {
  DRAFT: 0,
  UPCOMING: 10,
  OPEN: 20,
  CLOSING_TODAY: 25,
  CLOSED: 30,
  ALLOTMENT_PENDING: 35,
  ALLOTMENT_COMPLETED: 40,
  LISTING_PENDING: 45,
  LISTED: 50,
  WITHDRAWN: 99,
  CANCELLED: 99,
};

export const PROTECTED_TIMELINE_STATUSES = new Set<IpoStatus>([
  IpoStatus.WITHDRAWN,
  IpoStatus.CANCELLED,
]);

export const POST_ALLOTMENT_STATUSES = new Set<IpoStatus>([
  IpoStatus.ALLOTMENT_COMPLETED,
  IpoStatus.LISTING_PENDING,
  IpoStatus.LISTED,
]);

export const PROTECTED_DISCOVERY_STATUSES = new Set<IpoStatus>([
  IpoStatus.ALLOTMENT_PENDING,
  IpoStatus.ALLOTMENT_COMPLETED,
  IpoStatus.LISTING_PENDING,
  IpoStatus.LISTED,
  IpoStatus.WITHDRAWN,
  IpoStatus.CANCELLED,
]);

/**
 * Calculates current time components in Asia/Kolkata (IST = UTC+05:30).
 */
export function getNowInIST(now: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type: string) =>
    parts.find((p) => p.type === type)?.value || '00';

  const year = parseInt(getPart('year'), 10);
  const month = parseInt(getPart('month'), 10);
  const day = parseInt(getPart('day'), 10);
  const hour = parseInt(getPart('hour'), 10);
  const minute = parseInt(getPart('minute'), 10);
  const second = parseInt(getPart('second'), 10);
  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return { year, month, day, hour, minute, second, dateStr };
}

/**
 * Constructs a Date object representing the given dateStr (YYYY-MM-DD) at target IST time.
 */
export function createISTDateTime(
  dateStr: string,
  hours: number,
  minutes: number = 0,
  seconds: number = 0,
): Date {
  const h = String(hours).padStart(2, '0');
  const m = String(minutes).padStart(2, '0');
  const s = String(seconds).padStart(2, '0');
  return new Date(`${dateStr}T${h}:${m}:${s}+05:30`);
}

/**
 * Computes a new date string (YYYY-MM-DD) offset by a given number of days in UTC.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/**
 * Returns true strictly when transitioning forward along the lifecycle hierarchy
 * and never out of terminal WITHDRAWN / CANCELLED states.
 */
export function isMonotonicForwardTransition(
  fromStatus: IpoStatus,
  toStatus: IpoStatus,
): boolean {
  if (fromStatus === toStatus) {
    return false;
  }
  if (PROTECTED_TIMELINE_STATUSES.has(fromStatus)) {
    return false;
  }
  return IPO_STATUS_ORDER[toStatus] > IPO_STATUS_ORDER[fromStatus];
}

export type DeriveStatusParams = {
  explicitStatus?: string | null;
  currentStatus?: string | null;
  openDate?: string | null;
  closeDate?: string | null;
  nowDate?: Date;
  /**
   * Defaults to true (Admin manual updates can explicitly override protected/prior states).
   * Automated ingestion/sync callers should pass false to enforce monotonic forward progression
   * and ignore 'DRAFT' placeholders from adapters.
   */
  allowOverride?: boolean;
};

function isValidIpoStatus(val?: string | null): val is IpoStatus {
  return Boolean(val && Object.values(IpoStatus).includes(val as IpoStatus));
}

function deriveStatusFromDatesIST(
  openDate: string | null | undefined,
  closeDate: string | null | undefined,
  nowDate: Date,
): IpoStatus | null {
  const openDateOnly = openDate ? openDate.slice(0, 10) : null;
  const closeDateOnly = closeDate ? closeDate.slice(0, 10) : null;
  const validOpen =
    openDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(openDateOnly)
      ? openDateOnly
      : null;
  const validClose =
    closeDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(closeDateOnly)
      ? closeDateOnly
      : null;

  const todayIST = getNowInIST(nowDate).dateStr;

  if (validClose) {
    const closeThreshold = createISTDateTime(validClose, 17, 0, 0);
    if (todayIST > validClose || nowDate >= closeThreshold) {
      return IpoStatus.CLOSED;
    }
    if (todayIST === validClose && (!validOpen || validOpen <= todayIST)) {
      return IpoStatus.CLOSING_TODAY;
    }
  }

  if (validOpen && validOpen > todayIST) {
    return IpoStatus.UPCOMING;
  }

  if (validOpen && validOpen <= todayIST) {
    return IpoStatus.OPEN;
  }

  return null;
}

/**
 * Canonical IPO status derivation helper shared across discovery, IPO Guru sync, and Admin updates.
 */
export function deriveIpoStatus(params: DeriveStatusParams): IpoStatus {
  const {
    explicitStatus,
    currentStatus,
    openDate,
    closeDate,
    nowDate = new Date(),
    allowOverride = true,
  } = params;

  const current = isValidIpoStatus(currentStatus) ? currentStatus : null;
  const explicit = isValidIpoStatus(explicitStatus) ? explicitStatus : null;

  if (allowOverride) {
    // Explicit status change (e.g. Admin manual override) takes precedence when provided
    if (explicit && explicit !== current) {
      return explicit;
    }

    if (current && PROTECTED_DISCOVERY_STATUSES.has(current)) {
      return current;
    }

    if (explicit && explicit !== IpoStatus.DRAFT) {
      return explicit;
    }

    const dateDerived = deriveStatusFromDatesIST(openDate, closeDate, nowDate);
    if (dateDerived) {
      // Never downgrade e.g. CLOSING_TODAY -> OPEN when Admin edits unrelated fields without explicit dto.status
      if (
        current &&
        IPO_STATUS_ORDER[current] > IPO_STATUS_ORDER[dateDerived]
      ) {
        return current;
      }
      return dateDerived;
    }

    return current ?? explicit ?? IpoStatus.DRAFT;
  }

  // Automated mode (allowOverride === false): strictly monotonic, never reverts to DRAFT
  if (current && PROTECTED_TIMELINE_STATUSES.has(current)) {
    return current;
  }

  const incoming = explicit && explicit !== IpoStatus.DRAFT ? explicit : null;
  const dateDerived = deriveStatusFromDatesIST(openDate, closeDate, nowDate);

  const candidates: IpoStatus[] = [];
  if (current) candidates.push(current);
  if (dateDerived) candidates.push(dateDerived);
  if (incoming) candidates.push(incoming);

  if (candidates.length === 0) {
    return explicit ?? IpoStatus.DRAFT;
  }

  // Protected post-allotment / terminal statuses should not be jumped past except to higher canonical stages
  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (IPO_STATUS_ORDER[candidate] > IPO_STATUS_ORDER[best]) {
      best = candidate;
    }
  }
  return best;
}

export interface RecordStatusChangeAuditInput {
  ipoId: string;
  fromStatus: IpoStatus;
  toStatus: IpoStatus;
  sourceCode?: string;
  sourceReference: string;
  detectedAt?: Date;
}

/**
 * Best-effort audit writer for automated status changes (`IpoChangeEvent` with `STATUS_CHANGED`).
 * Never throws and safely no-ops in test environments where `ipoChangeEvent` / `source` delegates are omitted.
 */
export async function recordStatusChangeAudit(
  prismaLike: unknown,
  input: RecordStatusChangeAuditInput,
): Promise<void> {
  if (input.fromStatus === input.toStatus) {
    return;
  }

  try {
    const db = prismaLike as {
      source?: {
        findUnique?: (args: unknown) => Promise<{ id: string } | null>;
      };
      ipoChangeEvent?: {
        create?: (args: {
          data: Prisma.IpoChangeEventUncheckedCreateInput;
        }) => Promise<unknown>;
      };
    };

    if (typeof db?.ipoChangeEvent?.create !== 'function') {
      return;
    }

    let sourceId: string | null = null;
    if (input.sourceCode && typeof db?.source?.findUnique === 'function') {
      const source = await db.source
        .findUnique({
          where: { code: input.sourceCode },
          select: { id: true },
        })
        .catch(() => null);
      sourceId = source?.id ?? null;
    }

    await db.ipoChangeEvent.create({
      data: {
        ipoId: input.ipoId,
        fieldName: 'status',
        oldValue: input.fromStatus,
        newValue: input.toStatus,
        sourceId,
        sourceReference: input.sourceReference,
        detectedAt: input.detectedAt ?? new Date(),
        changeType: IpoChangeType.STATUS_CHANGED,
      },
    });
  } catch {
    // Best-effort audit: never break primary status transition
  }
}
