import { useState } from 'react';
import './loginpage.css';

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // derive endpoints from host (unchanged logic)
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
      {/* Left hero */}
      <section className="hero">
        <div className="login-info">
          <h1 className="main-title">Smart Inventory Management System</h1>
          <h2 className="slogan-head">Built for real-time control.</h2>
          <p className="slogan-sub">
            See everything. Sync instantly. Act with certainty.
          </p>
        </div>
      </section>

      {/* Right sidebar login */}
      <aside className="login-rail">
        <div className="login-card">
          <div className="login-header">
            <div className="login-title">HQ Branch</div>
            <div className="login-subtitle">Please login to your account</div>
          </div>

          <div className="login-form">
            <input
              type="text"
              className="input"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              type="password"
              className="input"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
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

export default LoginPage;