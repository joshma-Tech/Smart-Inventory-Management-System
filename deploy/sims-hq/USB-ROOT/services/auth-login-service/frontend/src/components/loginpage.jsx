import { useState } from 'react';
import './loginpage.css';
import heroWave from '../assets/login-bg1.png'; // Vite-friendly asset import

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const HOST = window.location.hostname;
  const LOGIN_URL = '/api/login';
  const GLOBAL = `http://${HOST}:5176`;

  const handleLogin = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setMessage('');
    setIsSuccess(null);
    try {
      const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessage(`🎉 Welcome ${data.username || username}!`);
        setIsSuccess(true);
        setTimeout(() => window.location.assign(GLOBAL), 300);
      } else {
        setMessage(`❌ ${data.error || data.message || 'Invalid credentials'}`);
        setIsSuccess(false);
      }
    } catch (e) {
      console.error(e);
      setMessage('🚨 Server error. Please try again later.');
      setIsSuccess(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Left: title/slogan on top and image below */}
      <section className="left-hero">
        <div className="hero-text">
          <h1 className="hero-title">Smart Inventory Management System</h1>
          <h3 className="hero-sub">Built for real-time control.</h3>
          <p className="hero-sub2">See everything. Sync instantly. Act with certainty.</p>
        </div>

        <div className="hero-image-wrap">
          <img className="hero-image" src={heroWave} alt="" />
        </div>
      </section>

      {/* Right: jet-black, content at TOP (25% width) */}
      <aside className="right-rail">
        <h1 className="portal-title">HQ Portal Login</h1>
        <div className="title-divider" />

        <div className="login-card">
          <div className="login-form">
            {/* Username */}
            <div className="field">
              <span className="icon-left" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M12 12c2.761 0 5-2.239 5-5S14.761 2 12 2 7 4.239 7 7s2.239 5 5 5zm0 2c-4.418 0-8 2.239-8 5v1h16v-1c0-2.761-3.582-5-8-5z"/>
                </svg>
              </span>
              <input
                type="text"
                className="input"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            {/* Password with eye toggle */}
            <div className="field">
              <span className="icon-left" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M17 8h-1V6a4 4 0 10-8 0v2H7a2 2 0 00-2 2v8a2 2 0 002 2h10a2 2 0 002-2v-8a2 2 0 00-2-2zm-6 0V6a3 3 0 116 0v2h-6z"/>
                </svg>
              </span>
              <input
                type={showPw ? 'text' : 'password'}
                className="input"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon-right"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                title={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M2.1 3.51L3.51 2.1l18.38 18.38-1.41 1.41-2.31-2.31A10.58 10.58 0 0112 21C6 21 1.73 16.82.46 12.82a1 1 0 010-.64c.49-1.6 1.46-3.24 2.82-4.78l-1.18-1.89zM7.7 9.1l1.54 1.54A2.99 2.99 0 0011 12a3 3 0 003 3c.35 0 .69-.06 1-.17l1.67 1.67A5 5 0 0112 17a5 5 0 01-4.3-7.9zM12 7a5 5 0 015 5c0 .46-.07.9-.2 1.32l3.3 3.3C21.89 14.72 23 13 23.54 12.18a1 1 0 000-1.36C21.89 8.8 18 5 12 5c-1.04 0-2.02.14-2.93.4l1.57 1.57C10.99 7 11.49 7 12 7z"/>
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M12 5c6 0 9.89 3.8 11.54 6.82.26.44.26.92 0 1.36C21.89 16.2 18 20 12 20S2.11 16.2.46 13.18a1.2 1.2 0 010-1.36C2.11 8.8 6 5 12 5zm0 3a4 4 0 100 8 4 4 0 000-8z"/>
                  </svg>
                )}
              </button>
            </div>

            <button className="btn" onClick={handleLogin} disabled={isLoading}>
              {isLoading ? 'Logging in…' : 'Login'}
            </button>

            {message && (
              <div className={`message ${isSuccess ? 'success' : 'error'}`}>
                {message}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}