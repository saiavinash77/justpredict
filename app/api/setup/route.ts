import { NextResponse } from 'next/server';
import {
  ensureContestConfig,
  formatDataError,
  getPredictionCounts,
  toContestConfig,
} from '@/lib/supabase-data';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const [config, counts] = await Promise.all([ensureContestConfig(), getPredictionCounts()]);

    return NextResponse.json({
      success: true,
      message: 'Supabase connection successful',
      config: toContestConfig(config, counts),
    });
  } catch (error) {
    console.error('Setup error:', error);

    return NextResponse.json(
      {
        success: false,
        message:
          'Failed to initialize Supabase. Run the SQL in supabase/schema.sql first, then retry.',
        error: formatDataError(error),
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const [config, counts] = await Promise.all([ensureContestConfig(), getPredictionCounts()]);

    return NextResponse.json({
      success: true,
      message: 'Supabase connection successful',
      database: {
        predictions: counts.totalEntries,
        contestConfigs: config ? 1 : 0,
      },
    });
  } catch (error) {
    console.error('Status check error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Supabase connection failed',
        error: formatDataError(error),
      },
      { status: 500 }
    );
  }
}
