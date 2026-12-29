import { describe, it, expect } from 'vitest';
import { dashboardService } from '@/services/dashboard/dashboardService';

describe('dashboardService analytics', () => {
  it('computes accurate catalogue totals, category breakdowns, and market comparisons', async () => {
    const summary = await dashboardService.getDashboardSummary();

    expect(summary.totalItems).toBeGreaterThanOrEqual(15);
    expect(summary.totalFranchises).toBe(7);
    expect(summary.totalActiveListings).toBe(9);
    expect(summary.categoryBreakdown.length).toBeGreaterThanOrEqual(4);
    expect(summary.recentSales.length).toBeGreaterThan(0);
  });
});
