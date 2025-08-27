import { useState } from 'react';
import './loginpage.css';

import leftPanel from '../assets/leftpanel.svg';   // themed art w/ copy
import portalLogo from '../assets/hq-portal-login.png';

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
    setIsLoading(true); setMessage(''); setIsSuccess(null);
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
      {/* LEFT: themed art */}
      <section className="left-hero">
        <img className="hero-bg" src={leftPanel} alt="" />
      </section>

      {/* RIGHT: login panel */}
      <aside className="right-rail">
        <img className="portal-logo" src={portalLogo} alt="SIMS Flow Manager — Headquarter Portal" />
        <div className="title-divider" />

        <div className="login-card">
          <div className="login-form">
            {/* Username */}
            <div className="field">
              <span className="icon-left" aria-hidden="true">
                {/* Heroicons user-solid */}
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                  <path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.418 0-8 2.239-8 5v1h16v-1c0-2.761-3.582-5-8-5Z"/>
                </svg>
              </span>
              <input
                type="text"
                className="input"
                placeholder="Username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            {/* Password */}
            <div className="field">
              <span className="icon-left" aria-hidden="true">
                {/* Heroicons lock-closed-solid (crisp) */}
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                  <path fillRule="evenodd" d="M12 1.5A5.25 5.25 0 0 0 6.75 6.75V9H6A2.25 2.25 0 0 0 3.75 11.25v7.5A2.25 2.25 0 0 0 6 21h12a2.25 2.25 0 0 0 2.25-2.25v-7.5A2.25 2.25 0 0 0 18 9h-.75V6.75A5.25 5.25 0 0 0 12 1.5Zm3.75 7.5V6.75a3.75 3.75 0 0 0-7.5 0V9h7.5Z" clipRule="evenodd"/>
                </svg>
              </span>
              <input
                type={showPw ? 'text' : 'password'}
                className="input"
                placeholder="Password"
                autoComplete="current-password"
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
                {/* eye glyph sits above the ::before inner disc */}
                <svg viewBox="0 0 24 24" width="16" height="16" fill="#3b4452" style={{position:'absolute'}}>
                  {showPw ? (
                    /* open eye */
                    <path d="M12 5c6 0 9.89 3.8 11.54 6.82.26.44.26.92 0 1.36C21.89 16.2 18 20 12 20S2.11 16.2.46 13.18a1.2 1.2 0 010-1.36C2.11 8.8 6 5 12 5zm0 4a4 4 0 104 4 4 4 0 00-4-4z"/>
                  ) : (
                    /* slashed eye */
                    <path d="M2.1 3.51L3.51 2.1l18.38 18.38-1.41 1.41-3.22-3.22C15.5 19.73 13.86 20 12 20 6 20 2.11 16.2.46 13.18a1.2 1.2 0 010-1.36A18.7 18.7 0 015.5 7.3l-3.4-3.79zM12 7c6 0 9.89 3.8 11.54 6.82.16.28.22.6.17.92l-4.3-4.3A7.94 7.94 0 0012 7z"/>
                  )}
                </svg>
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

        {/* bottom-center credit */}
        <div className="panel-footer">
          <a href="#" aria-label="AUT R&D | Academic Supervision">AUT R&amp;D | Academic Supervision</a>
        </div>
      </aside>
    </div>
  );
}