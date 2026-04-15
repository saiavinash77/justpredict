'use client';

import { useState, useEffect } from 'react';
import { getLeaderboardFn } from '@/lib/firebase';

type LeaderboardEntry = {
  rank: number;
  name: string;
  group: string;
  errorScore: number;
  isWinner: boolean;
  hallTicket: string;
};

export default function Leaderboard() {
  const [data, setData] = useState<{
    published: boolean;
    message?: string;
    leaderboard?: LeaderboardEntry[];
    totalEntries?: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const result = await getLeaderboardFn() as any;
        setData(result.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <div className="leaderboard-loading">Loading results...</div>;

  if (!data?.published) {
    return (
      <div className="leaderboard-pending">
        <div className="pending-icon">🤖</div>
        <h2>AI Verification In Progress</h2>
        <p>{data?.message || 'Results will be published after verification completes.'}</p>
      </div>
    );
  }

  return (
    <div className="leaderboard-wrapper">
      <div className="leaderboard-header">
        <h2>🏆 Final Leaderboard</h2>
        <p className="lb-subtitle">{data.totalEntries?.toLocaleString()} predictions submitted · Top 100 shown</p>
      </div>

      <div className="leaderboard-table">
        <div className="lb-header-row">
          <span>Rank</span>
          <span>Name</span>
          <span>Group</span>
          <span>Error Score</span>
          <span>Status</span>
        </div>

        {data.leaderboard?.map((entry) => (
          <div
            key={entry.rank}
            className={`lb-row ${entry.isWinner ? 'winner-row' : ''} ${entry.rank <= 3 ? `top-${entry.rank}` : ''}`}
          >
            <span className="lb-rank">
              {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`}
            </span>
            <span className="lb-name">{entry.name}</span>
            <span className="lb-group">{entry.group}</span>
            <span className="lb-error">{entry.errorScore === 0 ? '⚡ Perfect!' : `±${entry.errorScore}`}</span>
            <span className="lb-status">
              {entry.isWinner ? '🏆 Winner' : '✅ Verified'}
            </span>
          </div>
        ))}
      </div>

      <p className="lb-footer">
        Hall Ticket numbers are partially masked for privacy. Contact us on WhatsApp to claim your prize.
      </p>
    </div>
  );
}
