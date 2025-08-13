import { useState } from 'react';

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage]   = useState('');
  const [isSuccess, setIsSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // No envs: derive everything from the current host
  const HOST      = window.location.hostname;          // localhost or your LAN IP
  const LOGIN_URL = '/api/login';                      // Nginx/Vite proxy to gateway
  const GLOBAL    = `http://${HOST}:5176`;             // global-frontend

  const handleLogin = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setMessage('');
    setIsSuccess(null);

    try {
      const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // <- sets HttpOnly cookie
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
    <div style={{ padding: 20, fontFamily: 'Arial' }}>
      <h2>Login</h2>

      <input
        type="text"
        placeholder="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        style={{ padding: 8, marginBottom: 10 }}
      /><br />

      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ padding: 8, marginBottom: 10 }}
      /><br />

      <button
        type="button"
        onClick={handleLogin}
        disabled={isLoading}
        style={{ padding: '8px 16px', opacity: isLoading ? 0.6 : 1 }}
      >
        {isLoading ? 'Logging in…' : 'Login'}
      </button>

      {message && (
        <p style={{ marginTop: 20, fontWeight: 'bold', color: isSuccess ? 'green' : 'red' }}>
          {message}
        </p>
      )}
    </div>
  );
}

export default LoginPage;