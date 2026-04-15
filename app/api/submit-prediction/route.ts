import { NextRequest, NextResponse } from 'next/server';
import { resolveContestDeadline } from '@/lib/contest-deadline';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { ensureContestConfig } from '@/lib/supabase-data';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      hallTicket,
      name,
      dob,
      group,
      yearOfStudy,
      district,
      parentPhone,
      writingEamcet,
      eamcetEstimatedScore,
      predictedScores,
    } = body;

    if (
      !hallTicket ||
      !name ||
      !dob ||
      !group ||
      !yearOfStudy ||
      !district ||
      !parentPhone ||
      !predictedScores
    ) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    const config = await ensureContestConfig();
    const deadline = resolveContestDeadline(config.deadline);

    if (!config.contest_open || new Date() >= deadline) {
      return NextResponse.json(
        { success: false, message: 'Contest is closed' },
        { status: 400 }
      );
    }

    const existingResult = await supabaseAdmin
      .from('predictions')
      .select('id')
      .eq('hall_ticket', hallTicket)
      .maybeSingle();

    if (existingResult.error) {
      throw existingResult.error;
    }

    if (existingResult.data) {
      return NextResponse.json(
        { success: false, message: 'Hall ticket already submitted' },
        { status: 400 }
      );
    }

    const insertResult = await supabaseAdmin.from('predictions').insert({
      hall_ticket: hallTicket,
      name: name.trim(),
      dob,
      student_group: group,
      year_of_study: yearOfStudy,
      district: district.trim(),
      parent_phone: parentPhone,
      writing_eamcet: Boolean(writingEamcet),
      eamcet_estimated_score:
        typeof eamcetEstimatedScore === 'number' && Number.isFinite(eamcetEstimatedScore)
          ? eamcetEstimatedScore
          : null,
      predicted_scores: predictedScores,
      verified_status: 'PENDING',
    });

    if (insertResult.error) {
      if ((insertResult.error as { code?: string }).code === '23505') {
        return NextResponse.json(
          { success: false, message: 'Hall ticket already submitted' },
          { status: 400 }
        );
      }

      throw insertResult.error;
    }

    return NextResponse.json({
      success: true,
      message: 'Prediction submitted successfully',
    });
  } catch (error) {
    console.error('Submit prediction error:', error);

    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
