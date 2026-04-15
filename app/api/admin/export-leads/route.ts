import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

function csvEscape(value: unknown) {
  if (value === null || value === undefined) {
    return '""';
  }

  const stringValue =
    typeof value === 'string' ? value : typeof value === 'object' ? JSON.stringify(value) : String(value);

  return `"${stringValue.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get('filter') ?? 'all';

    let query = supabaseAdmin
      .from('predictions')
      .select(
        'hall_ticket, name, student_group, year_of_study, district, parent_phone, writing_eamcet, eamcet_estimated_score, predicted_scores, actual_scores, submitted_at, verified_status, error_score'
      )
      .order('submitted_at', { ascending: false });

    if (filter === 'eamcet') {
      query = query.eq('writing_eamcet', true);
    }

    if (filter === 'verified') {
      query = query.eq('verified_status', 'VERIFIED');
    }

    const predictionResult = await query;

    if (predictionResult.error) {
      throw predictionResult.error;
    }

    const csvHeaders = [
      'Hall Ticket',
      'Name',
      'Group',
      'Year of Study',
      'District',
      'Parent Phone',
      'Writing EAPCET',
      'EAPCET Estimated Score',
      'Predicted Scores',
      'Actual Scores',
      'Submitted At',
      'Status',
      'Error Score',
    ].join(',');

    const csvRows = (predictionResult.data ?? [])
      .map((pred) =>
        [
          pred.hall_ticket,
          pred.name,
          pred.student_group,
          pred.year_of_study,
          pred.district,
          pred.parent_phone,
          pred.writing_eamcet,
          pred.eamcet_estimated_score,
          pred.predicted_scores,
          pred.actual_scores,
          pred.submitted_at,
          pred.verified_status,
          pred.error_score,
        ]
          .map(csvEscape)
          .join(',')
      )
      .join('\n');

    return new NextResponse(`${csvHeaders}\n${csvRows}`, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="ap_predictor_${filter}_leads.csv"`,
      },
    });
  } catch (error) {
    console.error('Export leads error:', error);

    return NextResponse.json(
      { success: false, message: 'Failed to export leads' },
      { status: 500 }
    );
  }
}
