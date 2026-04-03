import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import Login from './components/Auth/Login';
import Dashboard from './components/Layout/Dashboard';

const API_BASE_URL = "http://localhost:5000/api/inventory";
const FILE_BASE_URL = "http://localhost:5000/";

function App() {
    const [token, setToken] = useState(localStorage.getItem('token'));

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken(null);
    };

    return (
        <Router>
            <Routes>
                <Route path="/login" element={!token ? <Login setToken={setToken} /> : <Navigate to="/dashboard" />} />
                <Route path="/dashboard" element={token ? <InventorySystem token={token} onLogout={handleLogout} /> : <Navigate to="/login" />} />
                <Route path="/" element={<Navigate to={token ? "/dashboard" : "/login"} />} />
            </Routes>
        </Router>
    );
}

const InventorySystem = ({ token, onLogout }) => {
    // --- UI & Navigation State ---
    const [leftTab, setLeftTab] = useState('search');
    const [rightTab, setRightTab] = useState('add');
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [inventoryList, setInventoryList] = useState([]);
    const [selectedFile, setSelectedFile] = useState(null);

    // --- Form & Search States ---
    const [formData, setFormData] = useState({
        documentNumber: '',
        entryDate: new Date().toISOString().split('T')[0],
        inventoryDate: '',
        vehicleNumber: '',
        make: '',
        model: '',
        manufacturingYear: '',
        assignedTo: '',
        takenOverBy: '',
        handedOverBy: '', // Ensure this matches the backend logic
        authorizedBy: ''
    });

    const [editData, setEditData] = useState({});

    const [searchFilters, setSearchFilters] = useState({
        documentNumber: '', vehicleNo: '', assignedTo: '',
        authorizedBy: '', takenOverBy: '', handedOverBy: '',
        entryDateFrom: '', entryDateTo: '', invDateFrom: '', invDateTo: ''
    });

    useEffect(() => {
        if (token) fetchInventory();
    }, [token]);

    const fetchInventory = async () => {
        try {
            const res = await axios.get(API_BASE_URL, { headers: { Authorization: `Bearer ${token}` } });
            setInventoryList(res.data);
        } catch (err) { console.error("Fetch error", err); }
    };

    // --- Action Handlers ---
    const handleVehicleLookup = async (vNumber) => {
        if (vNumber.length < 3) return;
        try {
            const res = await axios.get(`http://localhost:5000/api/vehicledetails/${vNumber}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data) {
                setFormData(prev => ({
                    ...prev,
                    make: res.data.make || '',
                    model: res.data.model || '',
                    manufacturingYear: res.data.manufacturingYear || ''
                }));
            }
        } catch (err) { console.log("Vehicle lookup: No master record found."); }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (name === 'vehicleNumber') handleVehicleLookup(value);
    };

    const handleFileChange = (e) => {
        setSelectedFile(e.target.files[0]);
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!selectedFile) return alert("Please upload the scanned document.");

        const data = new FormData();
        Object.keys(formData).forEach(key => data.append(key, formData[key]));
        data.append('document', selectedFile);

        try {
            await axios.post(API_BASE_URL, data, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            alert("New Record & Document Saved Successfully!");
            setFormData({
                documentNumber: '', entryDate: new Date().toISOString().split('T')[0],
                inventoryDate: '', vehicleNumber: '', make: '', model: '',
                manufacturingYear: '', assignedTo: '', takenOverBy: '',
                handedOverBy: '', authorizedBy: ''
            });
            setSelectedFile(null);
            fetchInventory();
            setRightTab('records');
        } catch (err) {
            alert("Error saving record. Check if Index No already exists.");
        }
    };

    const handleEditClick = () => {
        const user = JSON.parse(localStorage.getItem('user'));
        if (user?.role === 'admin' || prompt("Enter Modifying Password:") === "MOD@2026") {
            setEditData({ ...selectedRecord });
            setIsEditing(true);
        } else {
            alert("Unauthorized.");
        }
    };

    const handleUpdateRecord = async () => {
        try {
            await axios.put(`${API_BASE_URL}/${selectedRecord._id}`, editData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            alert("Updated!");
            setIsEditing(false);
            fetchInventory();
            setSelectedRecord(editData);
        } catch (err) { alert("Update failed."); }
    };

    // --- Document Viewer Component ---
    const RenderDocument = ({ path }) => {
        if (!path) return <p style={{ textAlign: 'center', marginTop: '20%' }}>No document attached.</p>;
        const fileUrl = `${FILE_BASE_URL}${path}`;
        const isPDF = path.toLowerCase().endsWith('.pdf');

        return (
            <div style={{ height: '100%', width: '100%', background: '#f1f1f1' }}>
                {isPDF ? (
                    <iframe src={fileUrl} title="DocView" style={{ width: '100%', height: '100%', border: 'none' }} />
                ) : (
                    <div style={{ overflow: 'auto', textAlign: 'center', height: '100%' }}>
                        <img src={fileUrl} alt="Scan" style={{ maxWidth: '100%', height: 'auto', padding: '10px' }} />
                    </div>
                )}
            </div>
        );
    };

    // --- Styles ---
    const tabStyle = (active) => ({
        flex: 1, padding: '12px', textAlign: 'center', cursor: 'pointer', fontSize: '13px',
        borderBottom: active ? '3px solid #007bff' : '1px solid #ddd',
        backgroundColor: active ? '#fff' : '#f8f9fa', fontWeight: active ? 'bold' : 'normal'
    });

    const inputStyle = (inactive) => ({
        width: '100%', padding: '8px', marginTop: '4px', borderRadius: '4px',
        border: '1px solid #ccc', boxSizing: 'border-box', fontSize: '13px',
        backgroundColor: inactive ? '#f1f3f5' : '#fff'
    });

    const thStyle = {
        padding: '12px', textAlign: 'left', backgroundColor: '#343a40', color: 'white',
        position: 'sticky', top: 0, zIndex: 1, whiteSpace: 'nowrap'
    };

    const handleClearForm = () => {
        setFormData({
            documentNumber: '',
            entryDate: new Date().toISOString().split('T')[0],
            inventoryDate: '',
            vehicleNumber: '',
            make: '',
            model: '',
            manufacturingYear: '',
            assignedTo: '',
            takenOverBy: '',
            handedOverBy: '',
            authorizedBy: ''
        });
        setSelectedFile(null);
        // Reset file input manually if needed
        const fileInput = document.getElementById('fileUpload');
        if (fileInput) fileInput.value = '';
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: 'Segoe UI, sans-serif' }}>
            <Dashboard onLogout={onLogout} />

            <div style={{ display: 'flex', flex: 1, overflow: 'hidden', gap: '15px', padding: '15px', backgroundColor: '#e9ecef' }}>

                {/* LEFT PANE (40%) */}
                <div style={{ width: '40%', display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
                    <div style={{ display: 'flex' }}>
                        <div style={tabStyle(leftTab === 'search')} onClick={() => { setLeftTab('search'); setIsEditing(false); }}>Search</div>
                        <div style={tabStyle(leftTab === 'details')} onClick={() => setLeftTab('details')}>Details</div>
                        <div style={tabStyle(leftTab === 'view')} onClick={() => setLeftTab('view')}>Document View</div>
                    </div>

                    <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
                        {leftTab === 'search' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <h4 style={{ margin: '0 0 10px 0', color: '#555', borderBottom: '1px solid #eee' }}>Filter Records</h4>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Index No</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, documentNumber: e.target.value })} /></div>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px' }}>Entry Date From</label><input type="date" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, entryDateFrom: e.target.value })} /></div>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px' }}>Entry Date To</label><input type="date" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, entryDateTo: e.target.value })} /></div>
                                </div>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px' }}>Inv Date From</label><input type="date" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, invDateFrom: e.target.value })} /></div>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px' }}>Inv Date To</label><input type="date" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, invDateTo: e.target.value })} /></div>
                                </div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Vehicle No</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, vehicleNo: e.target.value })} /></div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div><label style={{ fontSize: '12px' }}>Assigned To</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, assignedTo: e.target.value })} /></div>
                                    <div><label style={{ fontSize: '12px' }}>Authorized By</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, authorizedBy: e.target.value })} /></div>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div><label style={{ fontSize: '12px' }}>Taken Over By</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, takenOverBy: e.target.value })} /></div>
                                    <div><label style={{ fontSize: '12px' }}>Handed Over By</label><input type="text" style={inputStyle()} onChange={(e) => setSearchFilters({ ...searchFilters, handedOverBy: e.target.value })} /></div>
                                </div>
                                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                    <button style={{ flex: 1, padding: '10px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px' }}>Clear</button>
                                    <button style={{ flex: 2, padding: '10px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold' }}>Apply Search</button>
                                </div>
                            </div>
                        ) : leftTab === 'details' ? (
                            selectedRecord ? (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                        <h4 style={{ margin: 0 }}>Record: {selectedRecord.documentNumber}</h4>
                                        {!isEditing ? (
                                            <button onClick={handleEditClick} style={{ backgroundColor: '#f39c12', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px' }}>Edit</button>
                                        ) : (
                                            <div style={{ display: 'flex', gap: '5px' }}>
                                                <button onClick={() => setIsEditing(false)}>Cancel</button>
                                                <button onClick={handleUpdateRecord} style={{ backgroundColor: '#28a745', color: 'white' }}>Save</button>
                                            </div>
                                        )}
                                    </div>
                                    {['documentNumber', 'vehicleNumber', 'make', 'model', 'manufacturingYear', 'inventoryDate', 'assignedTo', 'takenOverBy', 'handedOverBy', 'authorizedBy'].map((field) => (
                                        <div key={field} style={{ gridColumn: field === 'authorizedBy' ? 'span 2' : 'span 1' }}>
                                            <label style={{ fontSize: '10px', fontWeight: 'bold' }}>{field.toUpperCase()}</label>
                                            <input value={isEditing ? editData[field] : selectedRecord[field]} disabled={!isEditing} style={inputStyle(!isEditing)} onChange={(e) => setEditData({ ...editData, [field]: e.target.value })} />
                                        </div>
                                    ))}
                                </div>
                            ) : <p style={{ textAlign: 'center', color: '#888', marginTop: '20%' }}>Select a record from the table.</p>
                        ) : (
                            selectedRecord ? <RenderDocument path={selectedRecord.documentPath} /> : <p style={{ textAlign: 'center', color: '#888', marginTop: '20%' }}>Select a record to view document.</p>
                        )}
                    </div>
                </div>

                {/* RIGHT PANE (60%) */}
                <div style={{ width: '60%', display: 'flex', flexDirection: 'column', background: 'white', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
                    <div style={{ display: 'flex', overflowY: 'auto' }}>
                        <div style={tabStyle(rightTab === 'add')} onClick={() => setRightTab('add')}>Add a Inventory</div>
                        <div style={tabStyle(rightTab === 'records')} onClick={() => setRightTab('records')}>Inventory Records</div>
                    </div>

                    <div style={{ padding: '20px', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        {rightTab === 'add' ? (
                            <form onSubmit={handleFormSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Index No</label><input name="documentNumber" value={formData.documentNumber} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Entry Date</label><input type="date" name="entryDate" value={formData.entryDate} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Vehicle No</label><input name="vehicleNumber" value={formData.vehicleNumber} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Inventory Date</label><input type="date" name="inventoryDate" value={formData.inventoryDate} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div style={{ gridColumn: 'span 2', display: 'flex', gap: '15px' }}>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Make</label><input name="make" value={formData.make} style={inputStyle()} onChange={handleInputChange} /></div>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Model</label><input name="model" value={formData.model} style={inputStyle()} onChange={handleInputChange} /></div>
                                    <div style={{ flex: 1 }}><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Manufacturing Year</label><input name="manufacturingYear" value={formData.manufacturingYear} style={inputStyle()} onChange={handleInputChange} /></div>
                                </div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Assigned To</label><input name="assignedTo" value={formData.assignedTo} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Taken Over By</label><input name="takenOverBy" value={formData.takenOverBy} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Handed Over By</label><input name="handedOverBy" value={formData.handedOverBy} style={inputStyle()} onChange={handleInputChange} /></div>
                                <div><label style={{ fontSize: '12px', fontWeight: 'bold' }}>Authorized By</label><input name="authorizedBy" value={formData.authorizedBy} style={inputStyle()} onChange={handleInputChange} /></div>

                                <div style={{ gridColumn: 'span 2', background: '#fff9db', padding: '10px', borderRadius: '4px', border: '1px solid #ffe066' }}>
                                    <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#856404' }}>Document Upload (Scanned PDF/Image) *</label>
                                    <input id="fileUpload" type="file" accept=".pdf,image/*" onChange={handleFileChange} style={{ ...inputStyle(), marginTop: '5px' }} />
                                </div>

                                {/* --- BUTTONS SECTION --- */}
                                <div style={{ gridColumn: 'span 2', display: 'flex', gap: '10px', marginTop: '10px' }}>
                                    <button
                                        type="button"
                                        onClick={handleClearForm}
                                        style={{ flex: 1, padding: '12px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
                                    >
                                        Clear Form
                                    </button>
                                    <button
                                        type="submit"
                                        style={{ flex: 2, padding: '12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
                                    >
                                        Submit Inventory
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div style={{ flex: 1, overflow: 'auto', border: '1px solid #ddd', borderRadius: '4px' }}>
                                <table style={{ width: '100%', minWidth: '1000px', borderCollapse: 'collapse', fontSize: '13px' }}>
                                    <thead>
                                        <tr>
                                            <th style={thStyle}>Index No</th>
                                            <th style={thStyle}>Entry Date</th>
                                            <th style={thStyle}>Inv Date</th>
                                            <th style={thStyle}>Vehicle No</th>
                                            <th style={thStyle}>Handed Over</th>
                                            <th style={thStyle}>Taken Over</th>
                                            {/* <th style={{ ...thStyle, textAlign: 'center', position: 'sticky', right: 0 }}>Action</th> */}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {inventoryList.map((item) => (
                                            <tr key={item._id} style={{ borderBottom: '1px solid #eee' }}>
                                                <td style={{ padding: '12px' }}>{item.documentNumber}</td>
                                                <td style={{ padding: '12px' }}>{new Date(item.createdAt).toLocaleDateString()}</td>
                                                <td style={{ padding: '12px' }}>{item.inventoryDate}</td>
                                                <td style={{ padding: '12px' }}>{item.vehicleNumber}</td>
                                                <td style={{ padding: '12px' }}>{item.handedOverBy}</td>
                                                <td style={{ padding: '12px' }}>{item.takenOverBy}</td>
                                                {/* <td style={{ padding: '12px', textAlign: 'center', position: 'sticky', right: 0, backgroundColor: '#fff', borderLeft: '1px solid #eee' }}>
                                                    <button onClick={() => { setSelectedRecord(item); setLeftTab('details'); }} style={{ padding: '4px 8px' }}>Data</button>
                                                    <button onClick={() => { setSelectedRecord(item); setLeftTab('view'); }} style={{ padding: '4px 8px', marginLeft: '5px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '3px' }}>Scan</button>
                                                </td> */}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default App;