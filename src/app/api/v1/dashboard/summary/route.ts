import { handleRouteError, ok } from '@/lib/api/http';
import { dashboardService } from '@/services/dashboard/dashboardService';

export async function GET() {
  try {
    const summary = await dashboardService.getDashboardSummary();
    return ok(summary, { cache: { sMaxAge: 60, staleWhileRevalidate: 300 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
