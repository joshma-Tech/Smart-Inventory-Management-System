import { useState } from 'react';
import './loginpage.css';

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage]   = useState('');
  const [isSuccess, setIsSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const HOST      = window.location.hostname;
  const LOGIN_URL = '/api/login';
  const GLOBAL    = `http://${HOST}:5176`;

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
        setTimeout(() => window.location.assign(GLOBAL), 150);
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
      {/* Left form side */}
      <div className="login-left">
        <div className="login-card">
          <div className="login-header">
            <div className="login-title">Admin Login</div>
            <div className="login-subtitle">Access HQ system</div>
          </div>
          <div className="login-form">
            <input
              className="input"
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <input
              className="input"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              className="btn"
              type="button"
              onClick={handleLogin}
              disabled={isLoading}
            >
              {isLoading ? 'Logging in…' : 'Login'}
            </button>
            {message && (
              <p className={`message ${isSuccess ? 'success' : 'error'}`}>
                {message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right visual side */}
      <div className="login-right">
        <div className="login-right-content">
          <h2>Smart Inventory HQ</h2>
          <p>
            Secure access to manage suppliers, products, and orders.
            Please login with your admin credentials.
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;