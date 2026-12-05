export interface ConsoleDashboardSummaryDto {
  ipoCounts: {
    total: number;
    upcoming: number;
    open: number;
    closed: number;
    listingSoon: number;
    withdrawn: number;
    cancelled: number;
  };
  marketBreakdown: {
    mainboard: number;
    sme: number;
  };
  exchangeBreakdown: {
    nse: number;
    bse: number;
    both: number;
  };
  notifications: {
    totalDeliveries: number;
    deliveredCount: number;
    failedCount: number;
    pendingCount: number;
    processingCount: number;
    deliverySuccessRatePercentage: number;
  };
  allotment: {
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    processingJobs: number;
    totalObservations: number;
    positiveAllotments: number;
  };
  publicationBreakdown?: {
    draft: number;
    published: number;
    archived: number;
  };
}
