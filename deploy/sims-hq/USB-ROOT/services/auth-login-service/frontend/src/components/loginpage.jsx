import { useState } from 'react';

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(null); // new state

  const handleLogin = async () => {
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage(`🎉 Welcome ${data.username || username}! Login successful.`);
        setIsSuccess(true);

        if (data.token) {
          localStorage.setItem('token', data.token);
        }
      } else {
        setMessage(`❌ Login failed: ${data.message || 'Invalid credentials'}`);
        setIsSuccess(false);
      }
    } catch (error) {
      console.error('Login Failed:', error);
      setMessage('🚨 Server error. Please try again later.');
      setIsSuccess(false);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial' }}>
      <h2>Login</h2>

      <input
        type="text"
        placeholder="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        style={{ padding: '8px', marginBottom: '10px' }}
      /><br />

      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ padding: '8px', marginBottom: '10px' }}
      /><br />

      <button onClick={handleLogin} style={{ padding: '8px 16px' }}>
        Login
      </button>

      {message && (
        <p style={{ marginTop: '20px', fontWeight: 'bold', color: isSuccess ? 'green' : 'red' }}>
          {message}
        </p>
      )}
    </div>
  );
}

export default LoginPage;