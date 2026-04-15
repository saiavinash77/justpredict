// app/page.tsx — Student Form Page
import PredictionForm from '@/components/PredictionForm';

export const metadata = {
  title: 'AP Inter Marks Predictor 2026 — Win Scholarships!',
  description: 'Predict your AP Intermediate marks and win scholarships. Contest closes when results drop!',
};

export default function HomePage() {
  return (
    <main className="page-home">
      <div className="top-section">
        <div className="leaders-row">
          <img src="/images/gandhi.jpg" alt="Mahatma Gandhi" className="leader-img" />
          <img src="/images/ambedkar.png" alt="B.R. Ambedkar" className="leader-img" />
          <img src="/images/bose.png" alt="Subhash Chandra Bose" className="leader-img" />
        </div>
        <h2 className="foundation-heading">INDEEPENDCE FONDATION</h2>
      </div>

      <div className="hero">
        <div className="hero-badge">🎯 AP Intermediate 2026</div>
        <h1>Predict Your Marks.<br />and a chance to get a scholarship</h1>
        <div className="scholarship-amount"><span className="upto">upto</span> ₹10,000 - ₹1,00,000</div>
        <p className="hero-sub">
          Enter your predicted marks before results drop.
          Our AI will verify your predictions and rank you on the leaderboard.
        </p>
      </div>

      <div className="container">
        <div className="how-it-works">
          <div className="step-card">
            <span className="step-num">01</span>
            <p>Enter your Hall Ticket & predicted marks</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card">
            <span className="step-num">02</span>
            <p>Submissions lock at 10:30 AM sharp</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card">
            <span className="step-num">03</span>
            <p>AI verifies marks in 4 days & ranks everyone</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card highlight">
            <span className="step-num">🏆</span>
            <p>Top predictors win scholarships!</p>
          </div>
        </div>

        <PredictionForm />
      </div>
    </main>
  );
}
