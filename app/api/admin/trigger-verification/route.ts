import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const pendingResult = await supabaseAdmin
      .from('predictions')
      .select('id')
      .eq('verified_status', 'PENDING')
      .is('verification_queued_at', null);

    if (pendingResult.error) {
      throw pendingResult.error;
    }

    const ids = (pendingResult.data ?? []).map((prediction) => prediction.id);

    if (!ids.length) {
      return NextResponse.json({
        success: true,
        message: 'No pending predictions to queue',
        queued: 0,
      });
    }

    const queueResult = await supabaseAdmin
      .from('predictions')
      .update({ verification_queued_at: new Date().toISOString() })
      .in('id', ids);

    if (queueResult.error) {
      throw queueResult.error;
    }

    return NextResponse.json({
      success: true,
      message: `Queued ${ids.length} predictions for verification`,
      queued: ids.length,
    });
  } catch (error) {
    console.error('Trigger verification error:', error);

    return NextResponse.json(
      { success: false, message: 'Failed to trigger verification' },
      { status: 500 }
    );
  }
}
