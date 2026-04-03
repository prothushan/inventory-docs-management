import React from 'react';

const ConfirmationModal = ({ isOpen, onClose, onConfirm, message }) => {
    if (!isOpen) return null;

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
            <div style={{ background: 'white', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
                <p>{message || "Are you sure you want to delete this?"}</p>
                <button onClick={onConfirm} style={{ marginRight: '10px', backgroundColor: 'red', color: 'white', border: 'none', padding: '8px 16px', cursor: 'pointer' }}>Delete</button>
                <button onClick={onClose} style={{ padding: '8px 16px', cursor: 'pointer' }}>Cancel</button>
            </div>
        </div>
    );
};

export default ConfirmationModal;