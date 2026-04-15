import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { ensureContestConfig, getPredictionCounts, maskHallTicket } from '@/lib/supabase-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [config, counts] = await Promise.all([ensureContestConfig(), getPredictionCounts()]);

    if (!config.results_published) {
      return NextResponse.json({
        published: false,
        leaderboard: [],
        totalEntries: counts.totalEntries,
      });
    }

    const predictionResult = await supabaseAdmin
      .from('predictions')
      .select('name, student_group, error_score, hall_ticket, verified_at')
      .eq('verified_status', 'VERIFIED')
      .order('error_score', { ascending: true, nullsFirst: false })
      .order('verified_at', { ascending: true, nullsFirst: false })
      .limit(100);

    if (predictionResult.error) {
      throw predictionResult.error;
    }

    const leaderboard = (predictionResult.data ?? []).map((prediction, index) => ({
      rank: index + 1,
      name: prediction.name,
      group: prediction.student_group,
      errorScore: prediction.error_score ?? 0,
      hallTicket: maskHallTicket(prediction.hall_ticket),
      verifiedAt: prediction.verified_at,
      isWinner: index < 10,
    }));

    return NextResponse.json({
      published: true,
      leaderboard,
      totalEntries: counts.totalEntries,
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);

    return NextResponse.json(
      { published: false, leaderboard: [], totalEntries: 0 },
      { status: 500 }
    );
  }
}
