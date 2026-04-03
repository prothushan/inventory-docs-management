import React from 'react';

const LeftPane = ({ setActiveView, activeView, handleLogout }) => {
    const menuItems = [
        { id: 'dashboard', label: 'Dashboard', icon: '📊' },
        { id: 'add', label: 'Add Inventory', icon: '➕' },
        { id: 'search', label: 'Search & View', icon: '🔍' },
        { id: 'users', label: 'User Management', icon: '👥' },
    ];

    return (
        <div className="sidebar" style={{ width: '500px', background: '#2c3e50', color: 'white', height: '100vh', padding: '20px' }}>
            <h2 style={{ textAlign: 'center', marginBottom: '30px' }}>Inventory System</h2>
            <ul style={{ listStyle: 'none', padding: 0 }}>
                {menuItems.map((item) => (
                    <li 
                        key={item.id}
                        onClick={() => setActiveView(item.id)}
                        style={{ 
                            padding: '12px', 
                            cursor: 'pointer', 
                            borderRadius: '4px',
                            background: activeView === item.id ? '#34495e' : 'transparent',
                            marginBottom: '5px'
                        }}
                    >
                        {item.icon} <span style={{ marginLeft: '10px' }}>{item.label}</span>
                    </li>
                ))}
            </ul>
            <button 
                onClick={handleLogout}
                style={{ marginTop: '50px', width: '100%', padding: '10px', background: '#e74c3c', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
                Logout
            </button>
        </div>
    );
};

export default LeftPane;