'use client';

import { useState, useEffect } from 'react';
import { submitPredictionFn, getContestConfigFn } from '@/lib/firebase';
import {
  formatContestDeadlineMessage,
  getContestDeadlineTitle,
  getCountdownParts,
  resolveContestDeadline,
} from '@/lib/contest-deadline';
import type { Group, SubjectScores, ContestConfig } from '@/lib/types';

const GROUP_SUBJECTS: Record<Group, { key: keyof SubjectScores; label: string; maxMarks: number }[]> = {
  MPC: [
    { key: 'subject1', label: 'Mathematics - IA', maxMarks: 75 },
    { key: 'subject2', label: 'Mathematics - IB', maxMarks: 75 },
    { key: 'subject3', label: 'Physics', maxMarks: 60 },
    { key: 'subject4', label: 'Chemistry', maxMarks: 60 },
    { key: 'subject5', label: 'English', maxMarks: 100 },
    { key: 'subject6', label: 'Second Language', maxMarks: 100 },
  ],
  BiPC: [
    { key: 'subject1', label: 'Botany', maxMarks: 60 },
    { key: 'subject2', label: 'Zoology', maxMarks: 60 },
    { key: 'subject3', label: 'Physics', maxMarks: 60 },
    { key: 'subject4', label: 'Chemistry', maxMarks: 60 },
    { key: 'subject5', label: 'English', maxMarks: 100 },
    { key: 'subject6', label: 'Second Language', maxMarks: 100 },
  ],
  CEC: [
    { key: 'subject1', label: 'Commerce', maxMarks: 100 },
    { key: 'subject2', label: 'Economics', maxMarks: 100 },
    { key: 'subject3', label: 'Civics', maxMarks: 100 },
    { key: 'subject4', label: 'English', maxMarks: 100 },
    { key: 'subject5', label: 'Second Language', maxMarks: 100 },
  ],
  HEC: [
    { key: 'subject1', label: 'History', maxMarks: 100 },
    { key: 'subject2', label: 'Economics', maxMarks: 100 },
    { key: 'subject3', label: 'Civics', maxMarks: 100 },
    { key: 'subject4', label: 'English', maxMarks: 100 },
    { key: 'subject5', label: 'Second Language', maxMarks: 100 },
  ],
};

type FormStep = 1 | 2 | 3 | 4;

const DISTRICTS = [
  'Srikakulam', 'Vizianagaram', 'Parvathipuram Manyam', 'Visakhapatnam', 'Anakapalli',
  'Kakinada', 'Konaseema', 'East Godavari', 'Eluru', 'Krishna', 'NTR', 'Guntur',
  'Bapatla', 'Palnadu', 'Prakasam', 'SPSR Nellore', 'Polavaram', 'Markapuram',
  'Kurnool', 'Nandyal', 'Sri Sathya Sai', 'Anantapur', 'Annamayya', 'YSR Kadapa',
  'Chittoor', 'Tirupati'
];

export default function PredictionForm() {
  const [step, setStep] = useState<FormStep>(1);
  const [config, setConfig] = useState<Partial<ContestConfig>>({});
  const [countdown, setCountdown] = useState(() => getCountdownParts(resolveContestDeadline()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [hallTicket, setHallTicket] = useState('');
  const [dob, setDob] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('1st Year');
  const [district, setDistrict] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [group, setGroup] = useState<Group>('MPC');
  const [writingEamcet, setWritingEamcet] = useState<boolean | null>(null);
  const [eamcetScore, setEamcetScore] = useState('');
  const [scores, setScores] = useState<Partial<SubjectScores>>({});
  const [consentGiven, setConsentGiven] = useState(false);

  const [showPrivacy, setShowPrivacy] = useState(false);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await (getContestConfigFn as any)();
        setConfig(data);
      } catch (e) {
        console.error('Failed to load config', e);
      }
    };
    fetchConfig();
  }, []);

  useEffect(() => {
    const updateCountdown = () => {
      setCountdown(getCountdownParts(resolveContestDeadline(config.deadline)));
    };

    updateCountdown();

    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [config.deadline]);

  const deadline = resolveContestDeadline(config.deadline);
  const deadlineMessage = formatContestDeadlineMessage(deadline);
  const deadlineTitle = getContestDeadlineTitle(deadline);
  const contestOpen = config.contestOpen !== false;
  const isOpen = contestOpen && countdown.totalMs > 0;

  const handleScoreChange = (key: keyof SubjectScores, value: string, max: number) => {
    const num = parseInt(value);
    if (value === '' || (num >= 0 && num <= max)) {
      setScores(prev => ({ ...prev, [key]: value === '' ? undefined : num }));
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!consentGiven) {
      setError('Please confirm your consent before submitting.');
      return;
    }

    const subjects = GROUP_SUBJECTS[group];
    for (const s of subjects) {
      if (scores[s.key] === undefined) {
        setError(`Please enter your predicted marks for ${s.label}`);
        return;
      }
    }

    setLoading(true);
    try {
      await submitPredictionFn({
        name,
        hallTicket,
        dob,
        yearOfStudy,
        district,
        parentPhone,
        group,
        writingEamcet: !!writingEamcet,
        eamcetEstimatedScore: writingEamcet && eamcetScore ? parseInt(eamcetScore) : null,
        predictedScores: scores,
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareText = "I just submitted my predictions on AP Predictor! Check it out and predict your marks too!";
    
    return (
      <div className="success-card">
        <h2>Application Submitted Successfully!</h2>
        <div className="mt-8 text-center">
          <p className="text-lg font-semibold mb-6">Share with your friends</p>
          <div className="flex justify-center gap-4 flex-wrap">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-share whatsapp"
              title="Share on WhatsApp"
            >
              💬 WhatsApp
            </a>
            <a
              href={`https://www.instagram.com/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-share instagram"
              title="Share on Instagram"
            >
              📷 Instagram
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!isOpen) {
    return (
      <div className="closed-card">
        <div className="closed-icon">🔒</div>
        <h2>Contest is Closed</h2>
        <p>
          {config.announcement ||
            `${deadlineMessage}. Submissions are no longer accepted. Check the leaderboard for results.`}
        </p>
        <a href="/leaderboard" className="btn-primary">View Results →</a>
      </div>
    );
  }

  return (
    <div className="form-wrapper">
      <div className="countdown-banner">
        <div className="countdown-copy">
          <span className="countdown-kicker">Live countdown</span>
          <h3>{deadlineTitle}</h3>
          <p>{deadlineMessage}. Lock in your prediction before the timer hits zero.</p>
        </div>
        <div className="countdown-grid" aria-label="Time remaining until submissions close">
          {[
            { label: 'Days', value: countdown.days },
            { label: 'Hours', value: countdown.hours },
            { label: 'Minutes', value: countdown.minutes },
            { label: 'Seconds', value: countdown.seconds },
          ].map(({ label, value }) => (
            <div key={label} className="countdown-block">
              <span className="countdown-value">{value}</span>
              <span className="countdown-label">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Step indicators */}
      <div className="steps-bar">
        {[1, 2, 3, 4].map(s => (
          <div key={s} className={`step-dot ${step >= s ? 'active' : ''} ${step > s ? 'done' : ''}`}>
            {step > s ? '✓' : s}
          </div>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* STEP 1: Entrance & Basic Info */}
      {step === 1 && (
        <div className="form-step">
          <div className="step-intro">
            <h3>Start Your Prediction</h3>
            <p>Select your intermediate group and enter your details to lock in your scholarship spot.</p>
          </div>
          <div className="field">
            <label>Intermediate Group</label>
            <div className="group-grid">
              {(['MPC', 'BiPC', 'CEC', 'HEC'] as Group[]).map(g => (
                <button
                  key={g}
                  className={`group-btn ${group === g ? 'selected' : ''}`}
                  onClick={() => setGroup(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Full Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Ravi Kumar"
            />
          </div>

          <div className="field">
            <label>Hall Ticket Number</label>
            <input
              type="text"
              value={hallTicket}
              onChange={e => setHallTicket(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit number"
              maxLength={10}
            />
            <span className="hint">{hallTicket.length}/10 digits</span>
          </div>

          <button
            className="btn-primary"
            onClick={() => {
              if (!name.trim()) return setError('Please enter your name');
              if (hallTicket.length !== 10) return setError('Hall Ticket must be 10 digits');
              setError('');
              setStep(2);
            }}
          >
            Next: Intermediate Status →
          </button>
        </div>
      )}

      {/* STEP 2: Secondary Details (DOB, District, EAPCET) */}
      {step === 2 && (
        <div className="form-step">
          <div className="field-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="field">
              <label>Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={e => setDob(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Year of Study</label>
              <select
                value={yearOfStudy}
                onChange={e => setYearOfStudy(e.target.value)}
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label>District</label>
            <input
              type="text"
              list="districts-list"
              value={district}
              onChange={e => setDistrict(e.target.value)}
              placeholder="Search or select your district"
            />
            <datalist id="districts-list">
              {DISTRICTS.map(d => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>

          {(group === 'MPC' || group === 'BiPC') && yearOfStudy === '2nd Year' && (
            <div className="field">
              <label>Are you writing EAMCET / EAPCET 2026?</label>
              <div className="radio-row">
                <button className={`radio-btn ${writingEamcet === true ? 'selected' : ''}`} onClick={() => setWritingEamcet(true)}>
                  ✅ Yes, I am
                </button>
                <button className={`radio-btn ${writingEamcet === false ? 'selected' : ''}`} onClick={() => setWritingEamcet(false)}>
                  ❌ No
                </button>
              </div>
            </div>
          )}

          {writingEamcet && (
            <div className="field">
              <label>Your estimated EAPCET score (out of 160)</label>
              <input
                type="number"
                value={eamcetScore}
                onChange={e => setEamcetScore(e.target.value)}
                placeholder="e.g. 120"
                min={0}
                max={160}
              />
            </div>
          )}

          <div className="btn-row">
            <button className="btn-ghost" onClick={() => setStep(1)}>← Back</button>
            <button
              className="btn-primary"
              onClick={() => {
                if (!dob) return setError('Please enter your DOB');
                if (!district) return setError('Please select your district');
                setError('');
                setStep(3);
              }}
            >
              Next: Mark Predictions →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Mark Predictions */}
      {step === 3 && (
        <div className="form-step">
          <h3>Predict Your Marks — {group}</h3>
          <p className="step-hint">Enter what you think you scored. Be honest — the AI will verify!</p>
          {GROUP_SUBJECTS[group].map(({ key, label, maxMarks }) => (
            <div className="field score-field" key={key}>
              <label>{label}</label>
              <div className="score-input-row">
                <input
                  type="number"
                  value={scores[key] ?? ''}
                  onChange={e => handleScoreChange(key, e.target.value, maxMarks)}
                  placeholder="0"
                  min={0}
                  max={maxMarks}
                />
                <span className="max-label">/ {maxMarks}</span>
              </div>
            </div>
          ))}
          <div className="btn-row">
            <button className="btn-ghost" onClick={() => setStep(2)}>← Back</button>
            <button
              className="btn-primary"
              onClick={() => {
                const subjects = GROUP_SUBJECTS[group];
                for (const s of subjects) {
                  if (scores[s.key] === undefined) return setError(`Enter marks for ${s.label}`);
                }
                setError('');
                setStep(4);
              }}
            >
              Review & Submit →
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Review & Consent */}
      {step === 4 && (
        <div className="form-step">
          <h3>Review Your Prediction</h3>
          <div className="review-card">
            <div className="text-center py-8">
              <div className="text-4xl mb-4">📝</div>
              <p className="text-lg font-semibold">Everything looks good!</p>
              <p className="text-sm text-gray-400">Please confirm your consent below to lock in your predictions.</p>
            </div>
          </div>
          <div className="field">
            <label>Parent / Guardian WhatsApp Number</label>
            <input
              type="tel"
              value={parentPhone}
              onChange={e => setParentPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
            />
            <span className="hint">We'll send results and scholarship notifications here.</span>
          </div>
          <label className="consent-label">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={e => setConsentGiven(e.target.checked)}
            />
            <span>
              I accept the <button type="button" className="underline font-bold text-primary" onClick={() => setShowPrivacy(true)}>Privacy Policy & Terms</button>.
              I understand this data will be used for verification and report generation.
            </span>
          </label>

          {showPrivacy && (
            <div className="privacy-modal">
              <div className="privacy-content">
                <div className="flex justify-between items-center mb-4">
                  <h3>Privacy Policy & Terms</h3>
                  <button onClick={() => setShowPrivacy(false)} className="close-btn">✕</button>
                </div>
                <div className="policy-text">
                  <p><strong>Last Updated: April 14, 2026</strong></p>
                  <h4>1. Acceptance of Terms</h4>
                  <p>By using this platform, you agree to the collection and processing of your data for the purpose of the "Inter-Predictor Reward Program" and "Historical College Matching."</p>
                  <h4>2. Eligibility & Parental Consent</h4>
                  <p>If you are under 18, you must provide the mobile number of a parent. By submitting, you confirm parental consent.</p>
                  <h4>3. Information We Collect</h4>
                  <p>We collect Hall Ticket, Stream, Parent Phone, Predicted Marks, and Actual Board Marks for verification.</p>
                  <h4>4. Purpose of Data Processing</h4>
                  <p>Data is used for AI verification, Historical Match Reports, and bridging the gap with educational partners for scholarships.</p>
                  <h4>5. Data Sharing</h4>
                  <p>We may share verified academic profiles with partner educational institutions to keep this service free. We do not sell data to telemarketers.</p>
                  <h4>6. Limitation of Liability</h4>
                  <p>Predictions are based on historical data. We are not liable for admission changes or third-party portal accuracy.</p>
                </div>
              </div>
            </div>
          )}
          <div className="btn-row">
            <button className="btn-ghost" onClick={() => setStep(3)}>← Edit</button>
            <button
              className="btn-primary"
              onClick={() => {
                if (parentPhone.length !== 10) return setError('Enter a valid 10-digit phone number');
                handleSubmit();
              }}
              disabled={loading || !consentGiven}
            >
              {loading ? 'Submitting...' : '🎯 Lock In My Prediction'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
