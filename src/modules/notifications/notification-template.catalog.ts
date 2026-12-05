import { NotificationType } from './notification.types';

export const NotificationTemplateKey = {
  NEW_IPO_PUBLISHED: 'NEW_IPO_PUBLISHED',
  IPO_OPENED: 'IPO_OPENED',
  IPO_CLOSING_TODAY: 'IPO_CLOSING_TODAY',
  IPO_CLOSED: 'IPO_CLOSED',
  IPO_ALLOTMENT_EXPECTED: 'IPO_ALLOTMENT_EXPECTED',
  IPO_ALLOTMENT_OUT: 'IPO_ALLOTMENT_OUT',
  ALLOTMENT_ALLOTTED: 'ALLOTMENT_ALLOTTED',
  ALLOTMENT_PARTIALLY_ALLOTTED: 'ALLOTMENT_PARTIALLY_ALLOTTED',
  ALLOTMENT_MULTI_ACCOUNT_WON: 'ALLOTMENT_MULTI_ACCOUNT_WON',
  IPO_LISTING_SOON: 'IPO_LISTING_SOON',
  IPO_LISTING_TODAY: 'IPO_LISTING_TODAY',
  IPO_LISTED_PRICE: 'IPO_LISTED_PRICE',
  IPO_DATA_CHANGED: 'IPO_DATA_CHANGED',
  IPO_DATA_QUALITY_WARNING: 'IPO_DATA_QUALITY_WARNING',
} as const;

export type NotificationTemplateKey =
  (typeof NotificationTemplateKey)[keyof typeof NotificationTemplateKey];

export interface DefaultNotificationTemplateDefinition {
  key: NotificationTemplateKey;
  name: string;
  description: string;
  category: 'LIFECYCLE' | 'ALLOTMENT' | 'LISTING' | 'DATA';
  notificationType: NotificationType;
  titleTemplate: string;
  bodyTemplate: string;
  variables: string[];
  displayOrder: number;
}

export const DEFAULT_NOTIFICATION_TEMPLATES: DefaultNotificationTemplateDefinition[] =
  [
    {
      key: NotificationTemplateKey.NEW_IPO_PUBLISHED,
      name: 'New IPO Announced',
      description:
        'Sent when a newly published Upcoming IPO is added to IPOVault.',
      category: 'LIFECYCLE',
      notificationType: NotificationType.IPO_OPENED,
      titleTemplate: 'New IPO: {companyName}',
      bodyTemplate:
        '{companyName}{symbolText} has been announced{openDateText}.',
      variables: ['companyName', 'symbol', 'symbolText', 'openDate', 'openDateText'],
      displayOrder: 1,
    },
    {
      key: NotificationTemplateKey.IPO_OPENED,
      name: 'IPO Subscription Opened',
      description: 'Sent when bidding opens on the IPO open date.',
      category: 'LIFECYCLE',
      notificationType: NotificationType.IPO_OPENED,
      titleTemplate: 'IPO Subscription Opened',
      bodyTemplate: 'Subscription for {companyName}{symbolText} is now open.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 2,
    },
    {
      key: NotificationTemplateKey.IPO_CLOSING_TODAY,
      name: 'Closing Today Reminder',
      description:
        'Sent at daytime on the final bidding day before subscription closes.',
      category: 'LIFECYCLE',
      notificationType: NotificationType.IPO_CLOSED,
      titleTemplate: 'Last Day: {companyName}',
      bodyTemplate:
        '{companyName}{symbolText} closes today. Submit your application before the issue closes.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 3,
    },
    {
      key: NotificationTemplateKey.IPO_CLOSED,
      name: 'IPO Subscription Closed',
      description: 'Sent after subscription bidding closes at 17:00 IST.',
      category: 'LIFECYCLE',
      notificationType: NotificationType.IPO_CLOSED,
      titleTemplate: 'IPO Subscription Closed',
      bodyTemplate: 'Subscription for {companyName}{symbolText} has closed.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 4,
    },
    {
      key: NotificationTemplateKey.IPO_ALLOTMENT_EXPECTED,
      name: 'Allotment Expected Today',
      description:
        'Sent at daytime on the expected allotment date while results are awaited.',
      category: 'ALLOTMENT',
      notificationType: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      titleTemplate: '{companyName} Allotment Expected Today',
      bodyTemplate:
        'Allotment for {companyName}{symbolText} is expected today. Check status once registrar results are published.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 5,
    },
    {
      key: NotificationTemplateKey.IPO_ALLOTMENT_OUT,
      name: 'IPO Allotment Out',
      description:
        'Sent immediately when live registrar allotment results are confirmed.',
      category: 'ALLOTMENT',
      notificationType: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      titleTemplate: 'IPO Allotment Out',
      bodyTemplate:
        '{companyName} allotment is now available. Check your allotment status.',
      variables: ['companyName', 'symbol', 'symbolText'],
      displayOrder: 6,
    },
    {
      key: NotificationTemplateKey.ALLOTMENT_ALLOTTED,
      name: 'Personal Result: Allotted',
      description:
        'Sent when an automated or saved-PAN check confirms full allotment.',
      category: 'ALLOTMENT',
      notificationType: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      titleTemplate: 'Allotment Status: Allotted',
      bodyTemplate:
        'Congratulations! Allotment received for {companyName}{symbolText} ({sharesAllotted} shares).',
      variables: [
        'companyName',
        'symbol',
        'symbolText',
        'sharesAllotted',
        'sharesApplied',
      ],
      displayOrder: 7,
    },
    {
      key: NotificationTemplateKey.ALLOTMENT_PARTIALLY_ALLOTTED,
      name: 'Personal Result: Partially Allotted',
      description:
        'Sent when an automated or saved-PAN check confirms partial allotment.',
      category: 'ALLOTMENT',
      notificationType: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      titleTemplate: 'Allotment Status: Partially Allotted',
      bodyTemplate:
        'Partial allotment received for {companyName}{symbolText} ({sharesAllotted} shares).',
      variables: [
        'companyName',
        'symbol',
        'symbolText',
        'sharesAllotted',
        'sharesApplied',
      ],
      displayOrder: 8,
    },
    {
      key: NotificationTemplateKey.ALLOTMENT_MULTI_ACCOUNT_WON,
      name: 'Personal Result: Multiple Accounts Allotted',
      description:
        'Aggregated alert when a bulk check wins allotment across 2 or more accounts.',
      category: 'ALLOTMENT',
      notificationType: NotificationType.ALLOTTED_RESULT_AVAILABLE,
      titleTemplate: 'Allotment Status: Allotted',
      bodyTemplate:
        'Congratulations! Allotment received across {allottedCount} accounts for {companyName}{symbolText}{totalSharesText}.',
      variables: [
        'companyName',
        'symbol',
        'symbolText',
        'allottedCount',
        'totalSharesAllotted',
        'totalSharesText',
      ],
      displayOrder: 9,
    },
    {
      key: NotificationTemplateKey.IPO_LISTING_SOON,
      name: 'IPO Listing Soon',
      description:
        'Sent within 3 days before the IPO scheduled exchange listing date.',
      category: 'LISTING',
      notificationType: NotificationType.IPO_LISTING_SOON,
      titleTemplate: 'IPO Listing Soon',
      bodyTemplate:
        '{companyName}{symbolText} is scheduled to list soon on {eventDate}.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 10,
    },
    {
      key: NotificationTemplateKey.IPO_LISTING_TODAY,
      name: 'IPO Lists Today',
      description:
        'Sent at daytime on the IPO listing date before live listing price is captured.',
      category: 'LISTING',
      notificationType: NotificationType.IPO_LISTING_SOON,
      titleTemplate: '{companyName} Lists Today',
      bodyTemplate: '{companyName}{symbolText} lists today on exchanges.',
      variables: ['companyName', 'symbol', 'symbolText', 'eventDate'],
      displayOrder: 11,
    },
    {
      key: NotificationTemplateKey.IPO_LISTED_PRICE,
      name: 'IPO Listed With Price & Gain %',
      description:
        'Sent when exchange listing price and gain/discount % are detected.',
      category: 'LISTING',
      notificationType: NotificationType.IPO_LISTING_SOON,
      titleTemplate: '{companyName} Listed at ₹{listingPrice}',
      bodyTemplate:
        '{companyName}{symbolText} listed at ₹{listingPrice}{gainSummary}.',
      variables: [
        'companyName',
        'symbol',
        'symbolText',
        'listingPrice',
        'listingGainPct',
        'gainSummary',
      ],
      displayOrder: 12,
    },
    {
      key: NotificationTemplateKey.IPO_DATA_CHANGED,
      name: 'IPO Data Updated',
      description:
        'Sent when canonical IPO fields (dates, price band, lot size) change.',
      category: 'DATA',
      notificationType: NotificationType.IPO_DATA_CHANGED,
      titleTemplate: 'IPO Data Updated',
      bodyTemplate:
        'Data updated for {companyName}{symbolText}: {fieldName} changed from "{oldValue}" to "{newValue}".',
      variables: [
        'companyName',
        'symbol',
        'symbolText',
        'fieldName',
        'oldValue',
        'newValue',
      ],
      displayOrder: 13,
    },
    {
      key: NotificationTemplateKey.IPO_DATA_QUALITY_WARNING,
      name: 'IPO Data Quality Warning',
      description:
        'Sent when an IPO has an actionable quality condition requiring review.',
      category: 'DATA',
      notificationType: NotificationType.IPO_DATA_QUALITY_WARNING,
      titleTemplate: 'IPO Data Quality Warning',
      bodyTemplate:
        'Data quality warning for {companyName}{symbolText}: {reason}.',
      variables: ['companyName', 'symbol', 'symbolText', 'qualityCondition', 'reason'],
      displayOrder: 14,
    },
  ];

/**
 * Renders `{placeholder}` tokens cleanly without breaking braces outside known keys.
 */
export function renderNotificationTemplate(
  template: string,
  variables: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (fullMatch, token: string) => {
    if (!(token in variables)) {
      return fullMatch;
    }
    const raw = variables[token];
    if (raw === null || raw === undefined) {
      return '';
    }
    return String(raw);
  });
}
