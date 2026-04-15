import type { ContestConfig, Prediction } from '@/lib/types';
import { supabaseAdmin } from '@/lib/supabase-admin';

type ContestConfigRow = {
  id: string;
  contest_open: boolean;
  deadline: string;
  verification_date: string;
  results_published: boolean;
  reward_description: string | null;
  announcement: string | null;
};

export type PredictionRow = {
  id: string;
  hall_ticket: string;
  name: string;
  dob: string | null;
  year_of_study: string;
  district: string | null;
  parent_phone: string | null;
  student_group: Prediction['group'];
  writing_eamcet: boolean;
  eamcet_estimated_score: number | null;
  predicted_scores: Prediction['predictedScores'];
  actual_scores: Prediction['actualScores'] | null;
  error_score: number | null;
  verified_status: Prediction['verifiedStatus'];
  submitted_at: string;
  verified_at: string | null;
  verification_queued_at: string | null;
};

const DEFAULT_REWARD = 'Top 10 closest predictors win scholarships!';
const DEFAULT_ANNOUNCEMENT = 'Submit your predictions before results drop!';

function defaultContestConfigValues() {
  const now = Date.now();

  return {
    id: 'main',
    contest_open: true,
    deadline: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    verification_date: new Date(now + 14 * 24 * 60 * 60 * 1000).toISOString(),
    results_published: false,
    reward_description: DEFAULT_REWARD,
    announcement: DEFAULT_ANNOUNCEMENT,
  };
}

async function insertDefaultContestConfig() {
  const { data, error } = await supabaseAdmin
    .from('contest_config')
    .insert(defaultContestConfigValues())
    .select('*')
    .single();

  if (!error && data) {
    return data as ContestConfigRow;
  }

  if ((error as { code?: string } | null)?.code === '23505') {
    const retryResult = await supabaseAdmin
      .from('contest_config')
      .select('*')
      .eq('id', 'main')
      .single();

    if (retryResult.error) {
      throw retryResult.error;
    }

    return retryResult.data as ContestConfigRow;
  }

  throw error;
}

export async function ensureContestConfig() {
  const { data, error } = await supabaseAdmin
    .from('contest_config')
    .select('*')
    .eq('id', 'main')
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    return data as ContestConfigRow;
  }

  return insertDefaultContestConfig();
}

export async function getPredictionCounts() {
  const [totalResult, verifiedResult] = await Promise.all([
    supabaseAdmin.from('predictions').select('id', { count: 'exact' }).limit(1),
    supabaseAdmin
      .from('predictions')
      .select('id', { count: 'exact' })
      .eq('verified_status', 'VERIFIED')
      .limit(1),
  ]);

  if (totalResult.error) {
    throw totalResult.error;
  }

  if (verifiedResult.error) {
    throw verifiedResult.error;
  }

  return {
    totalEntries: totalResult.count ?? 0,
    verifiedEntries: verifiedResult.count ?? 0,
  };
}

export function toContestConfig(
  row: ContestConfigRow,
  counts: { totalEntries?: number; verifiedEntries?: number } = {}
): ContestConfig {
  return {
    id: 'main',
    contestOpen: row.contest_open,
    deadline: row.deadline,
    verificationDate: row.verification_date,
    resultsPublished: row.results_published,
    rewardDescription: row.reward_description ?? DEFAULT_REWARD,
    totalEntries: counts.totalEntries ?? 0,
    verifiedEntries: counts.verifiedEntries ?? 0,
    announcement: row.announcement ?? DEFAULT_ANNOUNCEMENT,
  };
}

export function normalizeVerifiedStatus(value: string | null | undefined): Prediction['verifiedStatus'] {
  if (value === 'VERIFIED' || value === 'FAILED' || value === 'INVALID' || value === 'PENDING') {
    return value;
  }

  return 'PENDING';
}

export function maskHallTicket(hallTicket: string) {
  if (hallTicket.length <= 4) {
    return hallTicket;
  }

  return `${hallTicket.slice(0, 2)}******${hallTicket.slice(-2)}`;
}

export function formatDataError(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'object' && error && 'message' in error) {
    return String(error.message);
  }

  return 'Unknown error';
}
