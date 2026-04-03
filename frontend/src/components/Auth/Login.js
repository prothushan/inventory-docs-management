import React, { useState } from 'react';
import axios from 'axios';

const Login = ({ setToken }) => {
    const [credentials, setCredentials] = useState({ username: '', password: '' });
    const [error, setError] = useState('');

    const handleChange = (e) => {
        setCredentials({ ...credentials, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(''); // CRITICAL: Clear previous errors before trying again

        try {
            console.log("Attempting login for:", credentials.username);
            const res = await axios.post('http://localhost:5000/api/auth/login', credentials);
            
            if (res.data.token) {
                console.log("Login successful, token received.");
                localStorage.setItem('token', res.data.token);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                
                // This triggers the view switch in App.js
                setToken(res.data.token);
            }
        } catch (err) {
            console.error("Login failed:", err.response?.data?.message || err.message);
            setError('Invalid Username or Password');
        }
    };

    return (
        <div className="login-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f0f2f5' }}>
            <form onSubmit={handleSubmit} style={{ background: 'white', padding: '40px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '350px' }}>
                <h2 style={{ textAlign: 'center', color: '#333' }}>Vehicle System Login</h2>
                
                {error && (
                    <div style={{ backgroundColor: '#ffeef0', color: '#d73a49', padding: '10px', borderRadius: '4px', marginBottom: '15px', textAlign: 'center', border: '1px solid #ffcfd3' }}>
                        {error}
                    </div>
                )}

                <div style={{ marginBottom: '15px' }}>
                    <input 
                        name="username" 
                        placeholder="Username" 
                        onChange={handleChange} 
                        required 
                        style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
                    />
                </div>
                <div style={{ marginBottom: '20px' }}>
                    <input 
                        name="password" 
                        type="password" 
                        placeholder="Password" 
                        onChange={handleChange} 
                        required 
                        style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ddd', boxSizing: 'border-box' }}
                    />
                </div>
                <button 
                    type="submit" 
                    style={{ width: '100%', padding: '12px', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px' }}
                >
                    Login
                </button>
            </form>
        </div>
    );
};

export default Login;