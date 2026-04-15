'use client';

import Leaderboard from '@/components/Leaderboard';

export default function LeaderboardPage() {
  return (
    <main className="page-leaderboard p-8 max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">🏆 Live Leaderboard</h1>
        <p className="text-gray-400">The most accurate predictors for AP Inter 2026</p>
      </div>
      
      <Leaderboard />
      
      <div className="mt-12 text-center">
        <a href="/" className="text-primary hover:underline">← Back to Prediction Form</a>
      </div>
    </main>
  );
}
