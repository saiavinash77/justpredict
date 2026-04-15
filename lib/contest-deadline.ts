const INDIA_TIME_ZONE = 'Asia/Kolkata';
const INDIA_OFFSET_MINUTES = 5 * 60 + 30;
const DEADLINE_HOUR = 10;
const DEADLINE_MINUTE = 30;
const DEADLINE_UTC_HOUR = 5;
const DEADLINE_UTC_MINUTE = 0;

export type CountdownParts = {
  totalMs: number;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
};

function padTime(value: number) {
  return value.toString().padStart(2, '0');
}

function getIndiaDateParts(reference: Date) {
  const indiaNow = new Date(reference.getTime() + INDIA_OFFSET_MINUTES * 60 * 1000);

  return {
    year: indiaNow.getUTCFullYear(),
    month: indiaNow.getUTCMonth(),
    day: indiaNow.getUTCDate(),
  };
}

function isValidDate(value: Date) {
  return !Number.isNaN(value.getTime());
}

function normalizeMeridiem(value: string) {
  return value.replace(/\bam\b/g, 'AM').replace(/\bpm\b/g, 'PM');
}

export function getTodayTenThirtyDeadline(reference = new Date()) {
  const { year, month, day } = getIndiaDateParts(reference);
  return new Date(Date.UTC(year, month, day, DEADLINE_UTC_HOUR, DEADLINE_UTC_MINUTE, 0, 0));
}

export function resolveContestDeadline(deadline?: string | null, reference = new Date()) {
  const hardStop = getTodayTenThirtyDeadline(reference);

  if (!deadline) {
    return hardStop;
  }

  const configuredDeadline = new Date(deadline);

  if (!isValidDate(configuredDeadline)) {
    return hardStop;
  }

  return configuredDeadline.getTime() < hardStop.getTime() ? configuredDeadline : hardStop;
}

export function getCountdownParts(target: Date, reference = new Date()): CountdownParts {
  const totalMs = Math.max(target.getTime() - reference.getTime(), 0);
  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / (24 * 60 * 60));
  const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
  const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs,
    days: padTime(days),
    hours: padTime(hours),
    minutes: padTime(minutes),
    seconds: padTime(seconds),
  };
}

export function formatContestDeadlineMessage(target: Date, reference = new Date()) {
  const timeLabel = normalizeMeridiem(
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: INDIA_TIME_ZONE,
    }).format(target)
  );

  const targetDate = getIndiaDateParts(target);
  const referenceDate = getIndiaDateParts(reference);

  if (
    targetDate.year === referenceDate.year &&
    targetDate.month === referenceDate.month &&
    targetDate.day === referenceDate.day
  ) {
    return `Submissions close today at ${timeLabel}`;
  }

  const fullLabel = normalizeMeridiem(
    new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: INDIA_TIME_ZONE,
    }).format(target)
  );

  return `Submissions close on ${fullLabel}`;
}

export function getContestDeadlineTitle(target: Date, reference = new Date()) {
  const defaultDeadline = getTodayTenThirtyDeadline(reference);

  if (target.getTime() === defaultDeadline.getTime()) {
    return `Countdown to ${DEADLINE_HOUR}:${padTime(DEADLINE_MINUTE)} AM`;
  }

  return 'Submission countdown';
}
