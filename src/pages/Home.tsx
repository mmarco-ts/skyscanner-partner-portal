import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Sparkles } from 'lucide-react';

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="home-page-new">
      <header className="home-header">
        <h1 className="home-header-title">Analytics Portal</h1>
      </header>

      <section className="home-hero">
        <div className="home-hero-content">
          <h1 className="home-hero-title">Analytics Portal</h1>
          <p className="home-hero-subtitle">
            Powered by ThoughtSpot
          </p>
        </div>
      </section>

      <section className="home-section">
        <h2 className="home-section-title">Get Started</h2>
        <div className="home-cards-row">
          <button className="home-card" onClick={() => navigate('/dashboard')}>
            <div className="home-card-icon">
              <LayoutDashboard size={24} color="white" />
            </div>
            <div className="home-card-content">
              <h3>Liveboard</h3>
              <p>View embedded ThoughtSpot liveboard</p>
            </div>
          </button>
          <button className="home-card" onClick={() => navigate('/spotter')}>
            <div className="home-card-icon">
              <Sparkles size={24} color="white" />
            </div>
            <div className="home-card-content">
              <h3>AI Analytics</h3>
              <p>Ask questions in natural language with ThoughtSpot Spotter</p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
