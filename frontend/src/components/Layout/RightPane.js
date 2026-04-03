
import React from 'react';

const RightPane = ({ children, title }) => {
    return (
        <div className="main-content" style={{ flex: 1, padding: '30px', backgroundColor: '#f4f7f6', overflowY: 'auto' }}>
            <header style={{ marginBottom: '20px', borderBottom: '2px solid #ddd', paddingBottom: '10px' }}>
                <h1 style={{ color: '#333', fontSize: '24px' }}>{title}</h1>
            </header>
            <div className="content-container">
                {children}
            </div>
        </div>
    );
};

export default RightPane;