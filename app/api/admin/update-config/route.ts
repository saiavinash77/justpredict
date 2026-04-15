import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { ensureContestConfig, formatDataError, getPredictionCounts, toContestConfig } from '@/lib/supabase-data';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      contestOpen,
      deadline,
      verificationDate,
      resultsPublished,
      rewardDescription,
      announcement,
    } = body;

    const existing = await ensureContestConfig();
    const payload = {
      id: 'main',
      contest_open: typeof contestOpen === 'boolean' ? contestOpen : existing.contest_open,
      deadline: deadline || existing.deadline,
      verification_date: verificationDate || existing.verification_date,
      results_published:
        typeof resultsPublished === 'boolean' ? resultsPublished : existing.results_published,
      reward_description: rewardDescription ?? existing.reward_description,
      announcement: announcement ?? existing.announcement,
    };

    const configResult = await supabaseAdmin
      .from('contest_config')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .single();

    if (configResult.error) {
      throw configResult.error;
    }

    const counts = await getPredictionCounts();

    return NextResponse.json({
      success: true,
      message: 'Configuration updated successfully',
      config: toContestConfig(configResult.data as any, counts),
    });
  } catch (error) {
    console.error('Update config error:', error);

    return NextResponse.json(
      { success: false, message: formatDataError(error) || 'Failed to update configuration' },
      { status: 500 }
    );
  }
}
