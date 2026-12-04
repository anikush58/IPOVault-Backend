import { IpoChangeType, IpoStatus } from '@prisma/client';
import {
  createISTDateTime,
  deriveIpoStatus,
  isMonotonicForwardTransition,
  recordStatusChangeAudit,
} from './ipo-lifecycle.policy';

describe('IPO Lifecycle Policy Unit Tests', () => {
  describe('deriveIpoStatus (automated ingestion mode: allowOverride = false)', () => {
    it('prevents SME/SEBI DRAFT placeholder payloads from overwriting active or terminal canonical statuses', () => {
      const protectedOrActive: IpoStatus[] = [
        IpoStatus.UPCOMING,
        IpoStatus.OPEN,
        IpoStatus.CLOSING_TODAY,
        IpoStatus.CLOSED,
        IpoStatus.ALLOTMENT_PENDING,
        IpoStatus.ALLOTMENT_COMPLETED,
        IpoStatus.LISTING_PENDING,
        IpoStatus.LISTED,
        IpoStatus.WITHDRAWN,
        IpoStatus.CANCELLED,
      ];

      for (const currentStatus of protectedOrActive) {
        const result = deriveIpoStatus({
          explicitStatus: IpoStatus.DRAFT,
          currentStatus,
          nowDate: createISTDateTime('2026-09-15', 12, 0, 0),
          allowOverride: false,
        });
        expect(result).toBe(currentStatus);
      }
    });

    it('prevents stale NSE CLOSED/OPEN statuses from downgrading protected/advanced statuses', () => {
      for (const currentStatus of [
        IpoStatus.ALLOTMENT_PENDING,
        IpoStatus.ALLOTMENT_COMPLETED,
        IpoStatus.LISTING_PENDING,
        IpoStatus.LISTED,
        IpoStatus.WITHDRAWN,
        IpoStatus.CANCELLED,
      ]) {
        const result = deriveIpoStatus({
          explicitStatus: IpoStatus.CLOSED,
          currentStatus,
          openDate: '2026-09-01',
          closeDate: '2026-09-03',
          nowDate: createISTDateTime('2026-09-10', 12, 0, 0),
          allowOverride: false,
        });
        expect(result).toBe(currentStatus);
      }

      // On closing day before 17:00 IST, an NSE 'OPEN' payload must not revert CLOSING_TODAY back to OPEN
      expect(
        deriveIpoStatus({
          explicitStatus: IpoStatus.OPEN,
          currentStatus: IpoStatus.CLOSING_TODAY,
          openDate: '2026-09-08',
          closeDate: '2026-09-10',
          nowDate: createISTDateTime('2026-09-10', 11, 0, 0),
          allowOverride: false,
        }),
      ).toBe(IpoStatus.CLOSING_TODAY);
    });

    it('derives CLOSING_TODAY before 17:00 IST on closeDate and CLOSED at 17:00 IST in IST timezone', () => {
      // 16:59:59 IST on 2026-09-16 == 11:29:59 UTC (same UTC date, before market close)
      const beforeClose = createISTDateTime('2026-09-16', 16, 59, 59);
      expect(
        deriveIpoStatus({
          openDate: '2026-09-14',
          closeDate: '2026-09-16',
          nowDate: beforeClose,
          allowOverride: false,
        }),
      ).toBe(IpoStatus.CLOSING_TODAY);

      // 17:00:00 IST on 2026-09-16 == 11:30:00 UTC (same UTC date, at market close)
      const atClose = createISTDateTime('2026-09-16', 17, 0, 0);
      expect(
        deriveIpoStatus({
          openDate: '2026-09-14',
          closeDate: '2026-09-16',
          nowDate: atClose,
          allowOverride: false,
        }),
      ).toBe(IpoStatus.CLOSED);
    });
  });

  describe('deriveIpoStatus (admin edit mode: allowOverride = true)', () => {
    it('preserves CLOSING_TODAY when an admin edits unrelated fields without passing explicitStatus', () => {
      const result = deriveIpoStatus({
        explicitStatus: undefined,
        currentStatus: IpoStatus.CLOSING_TODAY,
        openDate: '2026-09-14',
        closeDate: '2026-09-16',
        nowDate: createISTDateTime('2026-09-16', 11, 0, 0),
        allowOverride: true,
      });
      expect(result).toBe(IpoStatus.CLOSING_TODAY);
    });
  });

  describe('isMonotonicForwardTransition', () => {
    it('allows strict forward transitions and rejects backward or post-terminal transitions', () => {
      expect(
        isMonotonicForwardTransition(IpoStatus.UPCOMING, IpoStatus.OPEN),
      ).toBe(true);
      expect(
        isMonotonicForwardTransition(
          IpoStatus.ALLOTMENT_PENDING,
          IpoStatus.LISTED,
        ),
      ).toBe(true);
      expect(isMonotonicForwardTransition(IpoStatus.OPEN, IpoStatus.OPEN)).toBe(
        false,
      );
      expect(
        isMonotonicForwardTransition(
          IpoStatus.ALLOTMENT_COMPLETED,
          IpoStatus.CLOSED,
        ),
      ).toBe(false);
      expect(
        isMonotonicForwardTransition(IpoStatus.WITHDRAWN, IpoStatus.LISTED),
      ).toBe(false);
      expect(
        isMonotonicForwardTransition(IpoStatus.CANCELLED, IpoStatus.OPEN),
      ).toBe(false);
    });
  });

  describe('recordStatusChangeAudit', () => {
    it('persists IpoChangeEvent with STATUS_CHANGED and safely ignores missing delegates', async () => {
      const createMock = jest.fn().mockResolvedValue({ id: 'chg-1' });
      const findUniqueMock = jest.fn().mockResolvedValue({ id: 'src-kfin' });
      const detectedAt = new Date('2026-09-28T10:00:00.000Z');

      await recordStatusChangeAudit(
        {
          source: { findUnique: findUniqueMock },
          ipoChangeEvent: { create: createMock },
        },
        {
          ipoId: 'ipo-1',
          fromStatus: IpoStatus.ALLOTMENT_PENDING,
          toStatus: IpoStatus.ALLOTMENT_COMPLETED,
          sourceCode: 'KFINTECH',
          sourceReference:
            'scheduler:ipo-timeline:allotment-confirmed:KFINTECH',
          detectedAt,
        },
      );

      expect(createMock).toHaveBeenCalledWith({
        data: {
          ipoId: 'ipo-1',
          fieldName: 'status',
          oldValue: IpoStatus.ALLOTMENT_PENDING,
          newValue: IpoStatus.ALLOTMENT_COMPLETED,
          sourceId: 'src-kfin',
          sourceReference:
            'scheduler:ipo-timeline:allotment-confirmed:KFINTECH',
          detectedAt,
          changeType: IpoChangeType.STATUS_CHANGED,
        },
      });

      // No-op when ipoChangeEvent delegate is absent
      await expect(
        recordStatusChangeAudit(
          {},
          {
            ipoId: 'ipo-1',
            fromStatus: IpoStatus.UPCOMING,
            toStatus: IpoStatus.OPEN,
            sourceReference: 'scheduler:test',
          },
        ),
      ).resolves.toBeUndefined();
    });
  });
});
