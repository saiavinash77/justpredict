'use client';

import { useEffect, useState } from 'react';
import { triggerVerificationFn, updateContestConfigFn } from '@/lib/firebase';
import type { ContestConfig } from '@/lib/types';

function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: number | string;
  sub?: string;
  color: string;
}) {
  return (
    <div className={`stat-card stat-${color}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

function DateTimeField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <div className="admin-field">
      <label>{label}</label>
      <input
        type="datetime-local"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="admin-input"
      />
      {hint && <span className="admin-hint">{hint}</span>}
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState({ total: 0, eamcet: 0, verified: 0, failed: 0 });
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [deadline, setDeadline] = useState('');
  const [verificationDate, setVerificationDate] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [contestOpen, setContestOpen] = useState(true);
  const [resultsPublished, setResultsPublished] = useState(false);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        const [configResponse, statsResponse] = await Promise.all([
          fetch('/api/contest-config'),
          fetch('/api/admin/stats'),
        ]);

        if (configResponse.ok) {
          const configData: ContestConfig = await configResponse.json();
          setContestOpen(configData.contestOpen);
          setResultsPublished(configData.resultsPublished);
          setRewardDescription(configData.rewardDescription || '');
          setAnnouncement(configData.announcement || '');

          if (configData.deadline) {
            setDeadline(toLocalDateTimeInput(configData.deadline));
          }

          if (configData.verificationDate) {
            setVerificationDate(toLocalDateTimeInput(configData.verificationDate));
          }
        }

        if (statsResponse.ok) {
          const statsData = await statsResponse.json();
          setStats(statsData);
        }
      } catch (error) {
        console.error('Error loading admin data:', error);
      }
    };

    loadData();
  }, []);

  const saveConfig = async () => {
    setSaving(true);

    try {
      await updateContestConfigFn({
        contestOpen,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        verificationDate: verificationDate ? new Date(verificationDate).toISOString() : undefined,
        rewardDescription,
        announcement,
        resultsPublished,
      });

      showMessage('success', 'Configuration saved successfully');
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to save config');
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerVerification = async () => {
    const pendingCount = Math.max(0, stats.total - stats.verified - stats.failed);

    if (!confirm(`This will queue ${pendingCount} predictions for verification. Continue?`)) {
      return;
    }

    setTriggering(true);

    try {
      const result = (await triggerVerificationFn()) as any;
      showMessage('success', `Queued ${result.data.queued} entries. Run the Python agent now.`);
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to queue verification');
    } finally {
      setTriggering(false);
    }
  };

  const handleExport = async (filter: 'all' | 'eamcet' | 'verified') => {
    setExporting(true);

    try {
      const response = await fetch(`/api/admin/export-leads?filter=${filter}`);
      if (!response.ok) {
        throw new Error('Failed to export leads');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ap_predictor_${filter}_leads_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);

      showMessage('success', 'Leads exported successfully');
    } catch (error: any) {
      showMessage('error', error.message || 'Failed to export leads');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <h1>AP Inter Predictor - Admin Panel</h1>
        <div className={`contest-badge ${contestOpen ? 'open' : 'closed'}`}>
          {contestOpen ? 'Contest Open' : 'Contest Closed'}
        </div>
      </div>

      {message && <div className={`toast toast-${message.type}`}>{message.text}</div>}

      <div className="stats-grid">
        <StatCard label="Total Entries" value={stats.total} color="blue" />
        <StatCard label="EAPCET Writers" value={stats.eamcet} sub="High value leads" color="green" />
        <StatCard label="Verified" value={stats.verified} sub="by AI agent" color="purple" />
        <StatCard label="Failed / Invalid" value={stats.failed} color="red" />
      </div>

      <div className="admin-grid">
        <div className="admin-card">
          <h2>Contest Settings</h2>

          <div className="admin-field">
            <label>Contest Status</label>
            <div className="toggle-row">
              <button
                className={`toggle-btn ${contestOpen ? 'active' : ''}`}
                onClick={() => setContestOpen(true)}
              >
                Open
              </button>
              <button
                className={`toggle-btn ${!contestOpen ? 'active danger' : ''}`}
                onClick={() => setContestOpen(false)}
              >
                Closed
              </button>
            </div>
          </div>

          <DateTimeField
            label="Submission Deadline"
            value={deadline}
            onChange={setDeadline}
            hint="Form auto-closes at this time. Set it to the result day morning."
          />

          <DateTimeField
            label="Verification Date"
            value={verificationDate}
            onChange={setVerificationDate}
            hint="When you plan to run the verification agent."
          />

          <div className="admin-field">
            <label>Reward Description</label>
            <textarea
              value={rewardDescription}
              onChange={(event) => setRewardDescription(event.target.value)}
              className="admin-input"
              rows={2}
              placeholder="e.g. Top 10 closest predictors win a scholarship"
            />
          </div>

          <div className="admin-field">
            <label>Announcement Banner</label>
            <textarea
              value={announcement}
              onChange={(event) => setAnnouncement(event.target.value)}
              className="admin-input"
              rows={2}
              placeholder="Shown to students on the form page"
            />
          </div>

          <div className="admin-field">
            <label>Publish Results to Public Leaderboard</label>
            <div className="toggle-row">
              <button
                className={`toggle-btn ${!resultsPublished ? 'active' : ''}`}
                onClick={() => setResultsPublished(false)}
              >
                Hidden
              </button>
              <button
                className={`toggle-btn ${resultsPublished ? 'active' : ''}`}
                onClick={() => setResultsPublished(true)}
              >
                Published
              </button>
            </div>
          </div>

          <button className="btn-save" onClick={saveConfig} disabled={saving}>
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>

        <div className="admin-col-right">
          <div className="admin-card">
            <h2>AI Verification Agent</h2>
            <p className="admin-desc">
              This queues all pending predictions in Supabase. Then run the Python agent on your
              machine to scrape BIEAP and write verified scores back.
            </p>

            <div className="verification-status">
              <div className="vstatus-row">
                <span>Pending</span>
                <strong>{Math.max(0, stats.total - stats.verified - stats.failed)}</strong>
              </div>
              <div className="vstatus-row">
                <span>Verified</span>
                <strong className="text-green">{stats.verified}</strong>
              </div>
              <div className="vstatus-row">
                <span>Failed</span>
                <strong className="text-red">{stats.failed}</strong>
              </div>
            </div>

            {verificationDate && (
              <div className="vdate-display">
                Scheduled: <strong>{new Date(`${verificationDate}:00`).toLocaleString('en-IN')}</strong>
              </div>
            )}

            <button
              className="btn-verify"
              onClick={handleTriggerVerification}
              disabled={triggering || stats.total === 0}
            >
              {triggering ? 'Queuing...' : 'Queue All for Verification'}
            </button>

            <div className="agent-cmd-box">
              <p>After queuing, run the agent:</p>
              <code>cd functions/agent && python verify.py</code>
            </div>
          </div>

          <div className="admin-card">
            <h2>Export Leads</h2>
            <p className="admin-desc">Download leads as CSV for outreach or college placement.</p>

            <div className="export-grid">
              <button
                className="export-btn export-all"
                onClick={() => handleExport('all')}
                disabled={exporting}
              >
                All Leads
                <br />
                <span>{stats.total} entries</span>
              </button>

              <button
                className="export-btn export-eamcet"
                onClick={() => handleExport('eamcet')}
                disabled={exporting}
              >
                EAPCET Writers
                <br />
                <span>{stats.eamcet} entries</span>
              </button>

              <button
                className="export-btn export-verified"
                onClick={() => handleExport('verified')}
                disabled={exporting}
              >
                Verified Only
                <br />
                <span>{stats.verified} entries</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function toLocalDateTimeInput(isoString: string): string {
  const date = new Date(isoString);
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
