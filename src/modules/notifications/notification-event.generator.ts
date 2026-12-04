import { Injectable } from '@nestjs/common';
import {
  AllotmentResultStatus,
  IpoChangeEvent,
  IpoLifecycleEvent,
} from '@prisma/client';
import {
  buildAllotmentResultDeduplicationKey,
  buildIpoAllotmentOutDeduplicationKey,
  buildIpoClosedDeduplicationKey,
  buildIpoDataChangedDeduplicationKey,
  buildIpoDataQualityWarningDeduplicationKey,
  buildIpoListingSoonDeduplicationKey,
  buildIpoOpenedDeduplicationKey,
  CreateNotificationInput,
  LISTING_SOON_WINDOW_DAYS,
  NotificationType,
} from './notification.types';

export interface IpoNotificationContext {
  id: string;
  companyName: string;
  symbol?: string | null;
  status?: string | null;
  lotSize?: number | null;
  priceBandHigh?: number | null;
}

export interface AllotmentObservationContext {
  id: string; // AllotmentCheckJobItem ID
  jobId: string;
  ipoId: string;
  status: AllotmentResultStatus;
  sharesApplied?: number | null;
  sharesAllotted?: number | null;
  maskedId: string;
}

@Injectable()
export class NotificationEventGenerator {
  /**
   * Generates a lifecycle notification input for a specific IPO and lifecycle event.
   */
  generateLifecycleNotification(
    userId: string,
    ipo: IpoNotificationContext,
    event: IpoLifecycleEvent,
    evaluationDate: Date = new Date(),
  ): CreateNotificationInput | null {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';

    if (event.eventType === 'OPEN') {
      return {
        userId,
        type: NotificationType.IPO_OPENED,
        title: 'IPO Subscription Opened',
        message: `Subscription for ${ipo.companyName}${symbolText} is now open.`,
        relatedEntityType: 'IPO',
        relatedEntityId: ipo.id,
        metadata: {
          companyName: ipo.companyName,
          symbol: ipo.symbol,
          eventDate: event.eventDate.toISOString(),
        },
        deduplicationKey: buildIpoOpenedDeduplicationKey(ipo.id, event.id),
      };
    }

    if (event.eventType === 'CLOSE') {
      return {
        userId,
        type: NotificationType.IPO_CLOSED,
        title: 'IPO Subscription Closed',
        message: `Subscription for ${ipo.companyName}${symbolText} has closed.`,
        relatedEntityType: 'IPO',
        relatedEntityId: ipo.id,
        metadata: {
          companyName: ipo.companyName,
          symbol: ipo.symbol,
          eventDate: event.eventDate.toISOString(),
        },
        deduplicationKey: buildIpoClosedDeduplicationKey(ipo.id, event.id),
      };
    }

    if (event.eventType === 'LISTING') {
      const isListingSoon = this.isWithinListingSoonWindow(
        event.eventDate,
        evaluationDate,
      );

      if (isListingSoon) {
        const eventDateIso = event.eventDate.toISOString().split('T')[0];
        return {
          userId,
          type: NotificationType.IPO_LISTING_SOON,
          title: 'IPO Listing Soon',
          message: `${ipo.companyName}${symbolText} is scheduled to list soon on ${eventDateIso}.`,
          relatedEntityType: 'IPO',
          relatedEntityId: ipo.id,
          metadata: {
            companyName: ipo.companyName,
            symbol: ipo.symbol,
            eventDate: event.eventDate.toISOString(),
            windowDays: LISTING_SOON_WINDOW_DAYS,
          },
          deduplicationKey: buildIpoListingSoonDeduplicationKey(
            ipo.id,
            eventDateIso,
          ),
        };
      }
    }

    return null;
  }

  /**
   * Generates a push alert when a new upcoming IPO is published on the backend.
   */
  generateNewIpoPublishedNotification(
    userId: string,
    ipo: IpoNotificationContext,
    openDateIso?: string,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    return {
      userId,
      type: NotificationType.IPO_OPENED,
      title: `New IPO: ${ipo.companyName}`,
      message: openDateIso
        ? `${ipo.companyName}${symbolText} has been announced and opens on ${openDateIso}.`
        : `${ipo.companyName}${symbolText} has been announced.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
        eventKind: 'NEW_IPO',
        ...(openDateIso ? { openDate: openDateIso } : {}),
      },
      deduplicationKey: `new_ipo_published:${ipo.id}`,
    };
  }

  /**
   * Generates a "Closing Today" reminder on the IPO's final subscription day.
   */
  generateClosingTodayNotification(
    userId: string,
    ipo: IpoNotificationContext,
    closeDateIso: string,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    return {
      userId,
      type: NotificationType.IPO_CLOSED,
      title: `Last Day: ${ipo.companyName}`,
      message: `${ipo.companyName}${symbolText} closes today. Submit your application before the issue closes.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
        eventKind: 'IPO_CLOSING_TODAY',
        eventDate: closeDateIso,
      },
      deduplicationKey: `ipo_closing_today:${ipo.id}:${closeDateIso}`,
    };
  }

  /**
   * Generates a "Lists Today" reminder on the IPO's listing day.
   */
  generateListingTodayNotification(
    userId: string,
    ipo: IpoNotificationContext,
    listingDateIso: string,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    return {
      userId,
      type: NotificationType.IPO_LISTING_SOON,
      title: `${ipo.companyName} Lists Today`,
      message: `${ipo.companyName}${symbolText} lists today on exchanges.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
        eventKind: 'IPO_LISTING_TODAY',
        eventDate: listingDateIso,
      },
      deduplicationKey: `ipo_listing_today:${ipo.id}:${listingDateIso}`,
    };
  }

  /**
   * Generates an "Allotment Expected Today" reminder on the IPO's expected allotment day
   * when registrar results are not yet confirmed available.
   */
  generateAllotmentExpectedTodayNotification(
    userId: string,
    ipo: IpoNotificationContext,
    allotmentDateIso: string,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    return {
      userId,
      type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      title: `${ipo.companyName} Allotment Expected Today`,
      message: `Allotment for ${ipo.companyName}${symbolText} is expected today. Check status once registrar results are published.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
        eventKind: 'IPO_ALLOTMENT_EXPECTED',
        eventDate: allotmentDateIso,
      },
      deduplicationKey: `ipo_allotment_expected:${ipo.id}:${allotmentDateIso}`,
    };
  }

  /**
   * Generates a notification once an IPO's actual listing price is available,
   * including the listing gain/discount percentage vs issue price when known.
   */
  generateListedPriceNotification(
    userId: string,
    ipo: IpoNotificationContext,
    listingPrice: number,
    listingGainPct?: number | null,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    const formattedPrice = Number(listingPrice.toFixed(2)).toString();

    let message = `${ipo.companyName}${symbolText} listed at ₹${formattedPrice}.`;
    let normalizedPct: number | null = null;
    if (
      listingGainPct !== undefined &&
      listingGainPct !== null &&
      Number.isFinite(listingGainPct)
    ) {
      normalizedPct = Number(listingGainPct.toFixed(2));
      const sign = normalizedPct > 0 ? '+' : '';
      const pctStr = `${sign}${normalizedPct}%`;
      const outcomeLabel =
        normalizedPct > 0
          ? 'listing gain'
          : normalizedPct < 0
          ? 'listing discount'
          : 'flat vs issue price';
      message = `${ipo.companyName}${symbolText} listed at ₹${formattedPrice} (${pctStr}, ${outcomeLabel}).`;
    }

    return {
      userId,
      type: NotificationType.IPO_LISTING_SOON,
      title: `${ipo.companyName} Listed at ₹${formattedPrice}`,
      message,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
        eventKind: 'IPO_LISTED_PRICE',
        listingPrice: Number(listingPrice.toFixed(2)),
        listingGainPct: normalizedPct,
      },
      deduplicationKey: `ipo_listed_price:${ipo.id}`,
    };
  }

  /**
   * Deterministic evaluation if eventDate is within LISTING_SOON_WINDOW_DAYS (3 days).
   */
  public isWithinListingSoonWindow(
    eventDate: Date,
    evaluationDate: Date,
  ): boolean {
    const evalStart = new Date(evaluationDate);
    evalStart.setHours(0, 0, 0, 0);

    const listingDate = new Date(eventDate);
    listingDate.setHours(0, 0, 0, 0);

    const diffTime = listingDate.getTime() - evalStart.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return diffDays >= 0 && diffDays <= LISTING_SOON_WINDOW_DAYS;
  }

  /**
   * Generates notification input for an IPO change event.
   */
  generateDataChangeNotification(
    userId: string,
    ipo: IpoNotificationContext,
    changeEvent: IpoChangeEvent,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    const fieldName = changeEvent.fieldName;
    const oldVal = changeEvent.oldValue ?? 'N/A';
    const newVal = changeEvent.newValue ?? 'N/A';

    return {
      userId,
      type: NotificationType.IPO_DATA_CHANGED,
      title: 'IPO Data Updated',
      message: `Data updated for ${ipo.companyName}${symbolText}: ${fieldName} changed from "${oldVal}" to "${newVal}".`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        companyName: ipo.companyName,
        symbol: ipo.symbol,
        changeEventId: changeEvent.id,
        changeType: changeEvent.changeType,
        fieldName: changeEvent.fieldName,
        oldValue: changeEvent.oldValue,
        newValue: changeEvent.newValue,
      },
      deduplicationKey: buildIpoDataChangedDeduplicationKey(
        ipo.id,
        changeEvent.id,
      ),
    };
  }

  /**
   * Generates notification input for actionable IPO data quality warnings.
   */
  generateQualityWarningNotification(
    userId: string,
    ipo: IpoNotificationContext,
    qualityCondition: 'NEEDS_REVIEW' | 'INCOMPLETE',
    reason: string,
  ): CreateNotificationInput {
    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';

    return {
      userId,
      type: NotificationType.IPO_DATA_QUALITY_WARNING,
      title: 'IPO Data Quality Warning',
      message: `Data quality warning for ${ipo.companyName}${symbolText}: ${reason}.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        companyName: ipo.companyName,
        symbol: ipo.symbol,
        qualityCondition,
        reason,
      },
      deduplicationKey: buildIpoDataQualityWarningDeduplicationKey(
        ipo.id,
        qualityCondition,
      ),
    };
  }

  /**
   * Generates notification input for definitive allotment observations.
   * Excludes UNKNOWN, FAILED, and transient statuses.
   * Strips all raw PAN, encrypted PAN, and hash information.
   */
  generateAllotmentResultNotification(
    userId: string,
    ipo: IpoNotificationContext,
    observation: AllotmentObservationContext,
  ): CreateNotificationInput | null {
    const status = observation.status;

    // Strict exclusion of non-allotted & transient statuses:
    // Per Requirement 9: Only send notifications when the user received allotment.
    // Do NOT send notifications for NOT_ALLOTTED or non-definitive states.
    const definitiveStatuses: AllotmentResultStatus[] = [
      AllotmentResultStatus.ALLOTTED,
      AllotmentResultStatus.PARTIALLY_ALLOTTED,
    ];

    if (!definitiveStatuses.includes(status)) {
      return null;
    }

    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    let title = 'Allotment Status: Allotted';
    let message = `Allotment received for ${ipo.companyName}${symbolText}.`;

    if (status === AllotmentResultStatus.ALLOTTED) {
      title = 'Allotment Status: Allotted';
      message = `Congratulations! Allotment received for ${ipo.companyName}${symbolText} (${observation.sharesAllotted ?? 'N/A'} shares).`;
    } else if (status === AllotmentResultStatus.PARTIALLY_ALLOTTED) {
      title = 'Allotment Status: Partially Allotted';
      message = `Partial allotment received for ${ipo.companyName}${symbolText} (${observation.sharesAllotted ?? 'N/A'} shares).`;
    }

    return {
      userId,
      type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      title,
      message,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        companyName: ipo.companyName,
        symbol: ipo.symbol,
        status: observation.status,
        sharesApplied: observation.sharesApplied ?? null,
        sharesAllotted: observation.sharesAllotted ?? null,
        maskedId: observation.maskedId, // Safe masked identifier only (e.g. ABCDE****F)
      },
      deduplicationKey: buildAllotmentResultDeduplicationKey(
        ipo.id,
        observation.id,
      ),
    };
  }

  /**
   * Generates ONE aggregated notification for a completed bulk allotment job.
   * Fires ONLY when >= 1 PAN/account received allotment (ALLOTTED or PARTIALLY_ALLOTTED).
   * Suppresses NOT_ALLOTTED, UNKNOWN, FAILED, and transient statuses.
   * Deduplicated strictly per (userId, ipoId) — never per-PAN or per-jobItem.
   */
  generateJobAllotmentSummaryNotification(
    userId: string,
    ipo: IpoNotificationContext,
    observations: AllotmentObservationContext[],
  ): CreateNotificationInput | null {
    const wonObservations = observations.filter(
      (obs) =>
        obs.status === AllotmentResultStatus.ALLOTTED ||
        obs.status === AllotmentResultStatus.PARTIALLY_ALLOTTED,
    );

    if (wonObservations.length === 0) {
      return null;
    }

    const symbolText = ipo.symbol ? ` (${ipo.symbol})` : '';
    const totalShares = wonObservations.reduce(
      (sum, obs) => sum + (obs.sharesAllotted ?? 0),
      0,
    );

    let title = 'Allotment Status: Allotted';
    let message = `Congratulations! Allotment received for ${ipo.companyName}${symbolText}.`;

    if (wonObservations.length === 1) {
      const onlyObs = wonObservations[0];
      if (onlyObs.status === AllotmentResultStatus.PARTIALLY_ALLOTTED) {
        title = 'Allotment Status: Partially Allotted';
        message = `Partial allotment received for ${ipo.companyName}${symbolText} (${onlyObs.sharesAllotted ?? 'N/A'} shares).`;
      } else {
        title = 'Allotment Status: Allotted';
        message = `Congratulations! Allotment received for ${ipo.companyName}${symbolText} (${onlyObs.sharesAllotted ?? 'N/A'} shares).`;
      }
    } else {
      title = 'Allotment Status: Allotted';
      message = `Congratulations! Allotment received across ${wonObservations.length} accounts for ${ipo.companyName}${symbolText}${totalShares > 0 ? ` (${totalShares} shares)` : ''}.`;
    }

    return {
      userId,
      type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      title,
      message,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol,
        status:
          wonObservations.length === 1
            ? wonObservations[0].status
            : AllotmentResultStatus.ALLOTTED,
        allottedCount: wonObservations.length,
        totalSharesAllotted: totalShares,
      },
      deduplicationKey: buildAllotmentResultDeduplicationKey(ipo.id),
    };
  }

  /**
   * Generates system notification when an IPO's allotment result availability is first detected.
   * Format:
   * Title: "IPO Allotment Out"
   * Body: "The allotment status for {companyName} is now available. Check your allotment status."
   */
  generateAllotmentOutNotification(
    userId: string,
    ipo: IpoNotificationContext,
  ): CreateNotificationInput {
    return {
      userId,
      type: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      title: 'IPO Allotment Out',
      message: `${ipo.companyName} allotment is now available. Check your allotment status.`,
      relatedEntityType: 'IPO',
      relatedEntityId: ipo.id,
      metadata: {
        ipoId: ipo.id,
        companyName: ipo.companyName,
        symbol: ipo.symbol ?? null,
      },
      deduplicationKey: buildIpoAllotmentOutDeduplicationKey(ipo.id),
    };
  }
}
