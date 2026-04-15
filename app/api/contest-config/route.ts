import { NextResponse } from 'next/server';
import {
  ensureContestConfig,
  formatDataError,
  getPredictionCounts,
  toContestConfig,
} from '@/lib/supabase-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [config, counts] = await Promise.all([ensureContestConfig(), getPredictionCounts()]);

    return NextResponse.json(toContestConfig(config, counts));
  } catch (error) {
    console.error('Get contest config error:', error);

    const now = Date.now();

    return NextResponse.json(
      {
        contestOpen: true,
        deadline: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
        verificationDate: new Date(now + 14 * 24 * 60 * 60 * 1000).toISOString(),
        resultsPublished: false,
        rewardDescription: 'Top 10 closest predictors win scholarships!',
        announcement: `Supabase is not ready yet: ${formatDataError(error)}`,
        totalEntries: 0,
        verifiedEntries: 0,
      },
      { status: 500 }
    );
  }
}
