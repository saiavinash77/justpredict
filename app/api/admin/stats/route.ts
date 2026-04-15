import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [totalResult, eamcetResult, verifiedResult, failedResult] = await Promise.all([
      supabaseAdmin.from('predictions').select('id', { count: 'exact' }).limit(1),
      supabaseAdmin
        .from('predictions')
        .select('id', { count: 'exact' })
        .eq('writing_eamcet', true)
        .limit(1),
      supabaseAdmin
        .from('predictions')
        .select('id', { count: 'exact' })
        .eq('verified_status', 'VERIFIED')
        .limit(1),
      supabaseAdmin
        .from('predictions')
        .select('id', { count: 'exact' })
        .in('verified_status', ['FAILED', 'INVALID'])
        .limit(1),
    ]);

    if (totalResult.error) {
      throw totalResult.error;
    }

    if (eamcetResult.error) {
      throw eamcetResult.error;
    }

    if (verifiedResult.error) {
      throw verifiedResult.error;
    }

    if (failedResult.error) {
      throw failedResult.error;
    }

    return NextResponse.json({
      total: totalResult.count ?? 0,
      eamcet: eamcetResult.count ?? 0,
      verified: verifiedResult.count ?? 0,
      failed: failedResult.count ?? 0,
    });
  } catch (error) {
    console.error('Get stats error:', error);

    return NextResponse.json(
      { total: 0, eamcet: 0, verified: 0, failed: 0 },
      { status: 500 }
    );
  }
}
