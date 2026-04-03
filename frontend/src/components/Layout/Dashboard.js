import React from 'react';

const Dashboard = ({ onLogout }) => {
    return (
        <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            padding: '10px 20px', 
            backgroundColor: '#2c3e50', 
            color: 'white',
            boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
        }}>
            <h2 style={{ margin: 0 }}>Vehicle Inventory System</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                <span>User: System Administrator</span>
                <button 
                    onClick={onLogout} 
                    style={{ 
                        padding: '6px 12px', 
                        backgroundColor: '#e74c3c', 
                        border: 'none', 
                        color: 'white', 
                        borderRadius: '4px', 
                        cursor: 'pointer' 
                    }}
                >
                    Logout
                </button>
            </div>
        </div>
    );
};

export default Dashboard;