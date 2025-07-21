import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
// Removed react-pdf imports to resolve compilation errors
// No longer need 'react-pdf/dist/esm/Page/AnnotationLayer.css' or 'react-pdf/dist/esm/Page/TextLayer.css'

// The base URL of our backend server.
const API_URL = 'http://localhost:5000';

// --- Custom Confirmation/Alert Modal Component ---
const ConfirmationModal = ({ show, title, message, onConfirm, onCancel, type }) => {
    if (!show) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-auto animate-fade-in">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">{title}</h3>
                <p className="text-gray-600 mb-6">{message}</p>
                <div className="flex justify-end space-x-3">
                    {type === 'confirm' && (
                        <button
                            onClick={onCancel}
                            className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-opacity-75"
                        >
                            Cancel
                        </button>
                    )}
                    <button
                        onClick={onConfirm}
                        className={`px-4 py-2 rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-opacity-75
                            ${type === 'confirm' ? 'bg-red-500 hover:bg-red-600 focus:ring-red-400 text-white' : 'bg-blue-500 hover:bg-blue-600 focus:ring-blue-400 text-white'}`
                        }
                    >
                        {type === 'confirm' ? 'Confirm' : 'OK'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Document Viewer Component (now uses iframe for PDF) ---
function DocumentViewer({ documentData }) {
    const [error, setError] = useState(null); // Keep error state for image loading
    const [isLoadingImage, setIsLoadingImage] = useState(true); // Only for images

    const fileUrl = documentData ? `${API_URL}${documentData.documentPath}` : null;
    const fileExtension = fileUrl?.split('.').pop().toLowerCase();

    useEffect(() => {
        // Reset state when documentData changes
        setError(null);
        setIsLoadingImage(true);
    }, [documentData]);

    if (!documentData || !fileUrl) {
        return (
            <div className="flex items-center justify-center h-full text-gray-500 italic p-4 border border-gray-300 rounded-lg">
                Select a document from the list to preview.
            </div>
        );
    }

    const isImageFile = ['jpg', 'jpeg', 'png', 'gif'].includes(fileExtension);
    const isPdfFile = fileExtension === 'pdf';

    return (
        <div className="flex flex-col items-center w-full mx-auto bg-white px-4 py-2 rounded-lg shadow-md h-full"> {/* Reduced vertical padding, added h-full */}
            <h3 className="text-xl font-semibold text-gray-800 mb-2">{documentData.documentName}</h3> {/* Reduced bottom margin */}

            {/* Container now uses flex-grow to take available vertical space, no fixed height */}
            <div className="relative w-full flex justify-center items-center overflow-hidden border border-gray-300 rounded-lg bg-gray-100 flex-grow">
                {error ? (
                    <div className="flex items-center justify-center h-full w-full text-red-500 text-center p-4">Error: {error}</div>
                ) : (
                    <>
                        {isPdfFile ? (
                            // Use iframe for PDF preview, appending #view=FitV for vertical fit
                            <iframe
                                src={`${fileUrl}#view=FitV`}
                                title="Document Preview"
                                className="w-full h-full border-0 rounded-md"
                                onError={() => setError('Failed to load PDF. Your browser might not support direct PDF embedding, or the file is corrupted.')}
                            >
                                <p className="text-gray-500 text-center p-4">Your browser does not support iframes. Please use the download link below.</p>
                            </iframe>
                        ) : isImageFile ? (
                            <>
                                {isLoadingImage && (
                                    <div className="absolute flex items-center justify-center h-full w-full text-gray-500">Loading image...</div>
                                )}
                                <img
                                    src={fileUrl}
                                    alt="Document Preview"
                                    className={`max-w-full max-h-full object-contain rounded-md shadow-sm ${isLoadingImage ? 'hidden' : 'block'}`}
                                    onLoad={() => setIsLoadingImage(false)}
                                    onError={() => {setError('Failed to load image.'); setIsLoadingImage(false);}}
                                />
                            </>
                        ) : (
                            <p className="text-gray-500 text-center p-4">
                                Preview not available directly in-app for this file type (`.{fileExtension}`).
                            </p>
                        )}
                    </>
                )}
            </div>

            <a href={fileUrl} target="_blank" rel="noopener noreferrer"
               className="mt-4 inline-flex items-center px-4 py-2 bg-green-600 text-white font-semibold rounded-md shadow-md hover:bg-green-700 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-75">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/>
                    <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/>
                </svg>
                Open Document in New Tab
            </a>
        </div>
    );
}

// Main App Component
function App() {
    // --- State Management ---
    const [activeTab, setActiveTab] = useState('add');

    // Form states for 'Add/Edit New Inventory Document'
    const [documentNumber, setDocumentNumber] = useState(''); // NEW: For manual sequential number
    const [vehicleNumber, setVehicleNumber] = useState('');
    const [inventoryDate, setInventoryDate] = useState('');
    const [make, setMake] = useState('');
    const [model, setModel] = useState('');
    const [manufacturingYear, setManufacturingYear] = useState('');
    const [assignedTo, setAssignedTo] = useState('');
    const [authorizedBy, setAuthorizedBy] = useState('');
    const [documentFile, setDocumentFile] = useState(null);
    const [documentFileName, setDocumentFileName] = useState(''); // To display chosen file name
    const [isEditing, setIsEditing] = useState(false); // Flag for edit mode
    const [editItemId, setEditItemId] = useState(null); // ID of item being edited

    // Search and list states
    const [searchCriteria, setSearchCriteria] = useState([{ field: 'vehicleNumber', value: '' }]);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [inventoryList, setInventoryList] = useState([]);
    const [sortConfig, setSortConfig] = useState({ key: 'uploadDate', direction: 'descending' });

    // State for document previewer
    const [selectedDocForPreview, setSelectedDocForPreview] = useState(null);

    // Modal states
    const [showModal, setShowModal] = useState(false);
    const [modalContent, setModalContent] = useState({ title: '', message: '', onConfirm: null, onCancel: null, type: 'alert' });

    // Custom alert function using the modal
    const showCustomAlert = (message, title = 'Notification') => {
        setModalContent({
            title: title,
            message: message,
            onConfirm: () => setShowModal(false),
            onCancel: null,
            type: 'alert'
        });
        setShowModal(true);
    };

    // Custom confirm function using the modal
    const showCustomConfirm = (message, onConfirmCallback, title = 'Confirmation') => {
        setModalContent({
            title: title,
            message: message,
            onConfirm: () => {
                onConfirmCallback();
                setShowModal(false);
            },
            onCancel: () => setShowModal(false),
            type: 'confirm'
        });
        setShowModal(true);
    };

    // Available search fields for the dropdown
    const searchOptions = [
        { value: 'documentNumber', label: 'Document Number' }, // Added documentNumber to search options
        { value: 'vehicleNumber', label: 'Vehicle Number' },
        { value: 'make', label: 'Make' },
        { value: 'model', label: 'Model' },
        { value: 'assignedTo', label: 'Assigned To' },
        { value: 'authorizedBy', label: 'Authorized By' },
    ];

    // --- Data Fetching ---
    const fetchInventory = useCallback(async () => {
        try {
            const params = {};
            searchCriteria.forEach(criteria => {
                if (criteria.value) {
                    params[criteria.field] = criteria.value;
                }
            });
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const response = await axios.get(`${API_URL}/api/inventory`, { params });
            setInventoryList(response.data);
        } catch (error) {
            console.error('Error fetching inventory:', error);
            showCustomAlert('Failed to fetch inventory data. Please check your network and backend server.', 'Fetch Error');
        }
    }, [searchCriteria, startDate, endDate]); // Dependencies for useCallback

    // NEW: Fetch last document number for suggestion
    const fetchLastDocumentNumber = useCallback(async () => {
        try {
            const response = await axios.get(`${API_URL}/api/inventory/last-document-number`);
            // Suggest the next number, or 1 if no documents exist
            setDocumentNumber((response.data.lastDocumentNumber + 1).toString());
        } catch (error) {
            console.error('Error fetching last document number:', error);
            // If fetching fails, default to 1 and let user manually enter
            setDocumentNumber('1');
            showCustomAlert('Failed to fetch suggested document number. Please enter it manually.', 'Suggestion Error');
        }
    }, []);


    useEffect(() => {
        fetchInventory();
    }, [fetchInventory]); // Trigger fetch when dependencies change

    // NEW: Fetch last document number when 'add' tab is activated and not in edit mode
    useEffect(() => {
        if (activeTab === 'add' && !isEditing) {
            fetchLastDocumentNumber();
        }
    }, [activeTab, isEditing, fetchLastDocumentNumber]);


    // --- Form Handlers ---
    const handleVehicleNumberChange = async (e) => {
        const num = e.target.value.toUpperCase(); // Ensure input is uppercase
        setVehicleNumber(num);

        if (num.length > 3 && !isEditing) { // Only auto-fill if not in edit mode
            try {
                const response = await axios.get(`${API_URL}/api/vehicle-details/${num}`);
                setMake(response.data.make || '');
                setModel(response.data.model || '');
                setManufacturingYear(response.data.manufacturingYear || '');
            } catch (error) {
                setMake('');
                setModel('');
                setManufacturingYear('');
                if (error.response && error.response.status === 404) {
                    console.log('Vehicle details not found for:', num);
                } else {
                    console.error('Error fetching vehicle details:', error);
                    showCustomAlert('Failed to fetch auto-fill details. Please enter details manually.', 'Auto-fill Error');
                }
            }
        } else if (!isEditing) { // Clear fields if vehicle number is too short and not editing
            setMake('');
            setModel('');
            setManufacturingYear('');
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        setDocumentFile(file);
        if (file) {
            setDocumentFileName(file.name);
        } else {
            setDocumentFileName('');
        }
    };

    const resetForm = () => {
        setDocumentNumber(''); // Reset document number
        setVehicleNumber('');
        setInventoryDate('');
        setMake('');
        setModel('');
        setManufacturingYear('');
        setAssignedTo('');
        setAuthorizedBy('');
        setDocumentFile(null);
        setDocumentFileName('');
        setIsEditing(false);
        setEditItemId(null);
        // Explicitly clear the file input element's value
        const fileInput = document.getElementById('documentFileInput');
        if (fileInput) {
            fileInput.value = '';
        }
        // Re-fetch suggested document number for new entry
        fetchLastDocumentNumber();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Basic client-side validation
        if (!documentNumber || !make || !model || !manufacturingYear || !vehicleNumber || !inventoryDate || !assignedTo || !authorizedBy) {
            showCustomAlert('Please fill all required fields.', 'Validation Error');
            return;
        }
        if (!documentFile && !isEditing) { // Document file is required only for new additions
            showCustomAlert('Please select an inventory document.', 'Validation Error');
            return;
        }

        const formData = new FormData();
        formData.append('documentNumber', documentNumber); // NEW: Send document number
        formData.append('vehicleNumber', vehicleNumber.toUpperCase()); // Ensure uppercase for backend
        formData.append('inventoryDate', inventoryDate);
        formData.append('make', make);
        formData.append('model', model);
        formData.append('manufacturingYear', manufacturingYear);
        formData.append('assignedTo', assignedTo);
        formData.append('authorizedBy', authorizedBy);
        // Only append document and documentName if a new file is selected or if in add mode
        if (documentFile) {
            formData.append('documentName', documentFile.name); // Derived from original file name
            formData.append('document', documentFile); // CRITICAL: File field name MUST be 'document'
        } else if (isEditing && documentFileName) {
            // If in edit mode and no new file is selected, but original document name exists, send it
            formData.append('documentName', documentFileName);
        }

        try {
            if (isEditing) {
                // Update existing document
                await axios.put(`${API_URL}/api/inventory/${editItemId}`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                showCustomAlert('Inventory document updated successfully!', 'Success');
            } else {
                // Add new document
                await axios.post(`${API_URL}/api/inventory`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                showCustomAlert('Inventory document added successfully!', 'Success');
            }
            resetForm(); // Reset form states
            fetchInventory(); // Refresh the list
        } catch (error) {
            console.error('Error submitting inventory:', error.response ? error.response.data : error.message);
            showCustomAlert(`Failed to save inventory document: ${error.response ? (error.response.data.message || 'Server error') : error.message}`, 'Submission Error');
        }
    };

    // --- Search & Filter Handlers ---
    const handleSearchCriteriaChange = (index, field, value) => {
        const newCriteria = [...searchCriteria];
        newCriteria[index] = { ...newCriteria[index], [field]: value };
        setSearchCriteria(newCriteria);
    };

    const handleAddSearchRow = () => {
        setSearchCriteria([...searchCriteria, { field: searchOptions[0].value, value: '' }]);
    };

    const handleRemoveSearchRow = (index) => {
        const newCriteria = searchCriteria.filter((_, i) => i !== index);
        setSearchCriteria(newCriteria.length > 0 ? newCriteria : [{ field: searchOptions[0].value, value: '' }]);
    };

    const handleDateRangeChange = (e) => {
        const { name, value } = e.target;
        if (name === "startDate") {
            setStartDate(value);
        } else {
            setEndDate(value);
        }
    };

    // --- Table Sorting ---
    const sortedInventoryList = useMemo(() => {
        let sortableItems = [...inventoryList];
        if (sortConfig.key) {
            sortableItems.sort((a, b) => {
                const valA = a[sortConfig.key];
                const valB = b[sortConfig.key];
                let comparison = 0;

                // Handle documentNumber as a number for sorting
                if (sortConfig.key === 'documentNumber') {
                    comparison = (parseInt(valA) || 0) - (parseInt(valB) || 0);
                } else if (sortConfig.key === 'uploadDate' || sortConfig.key === 'inventoryDate') {
                    comparison = new Date(valA).getTime() - new Date(valB).getTime(); // Compare timestamps
                } else if (typeof valA === 'number') {
                    comparison = valA - valB;
                } else if (typeof valA === 'string' && typeof valB === 'string') {
                    comparison = valA.localeCompare(valB);
                }
                return sortConfig.direction === 'ascending' ? comparison : -comparison;
            });
        }
        return sortableItems;
    }, [inventoryList, sortConfig]);

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') direction = 'descending';
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (name) => {
        if (sortConfig.key !== name) return '';
        return sortConfig.direction === 'ascending' ? ' ▲' : ' ▼';
    };

    // --- CSV Export ---
    const convertToCSV = (data) => {
        const headers = ['Document Number', 'Vehicle Number', 'Inventory Date', 'Make', 'Model', 'Manufacturing Year', 'Assigned To', 'Authorized By', 'Document Name', 'Upload Date', 'Document Link', 'Document ID']; // Added Document ID
        const rows = data.map(doc => [
            doc.documentNumber, // Added documentNumber
            doc.vehicleNumber,
            new Date(doc.inventoryDate).toLocaleDateString(),
            doc.make,
            doc.model,
            doc.manufacturingYear,
            doc.assignedTo,
            doc.authorizedBy,
            doc.documentName,
            new Date(doc.uploadDate).toLocaleDateString(),
            `${API_URL}${doc.documentPath}`,
            doc.documentId // Added documentId
        ].map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')); // Enclose fields in quotes and escape internal quotes
        return [headers.map(h => `"${h}"`).join(','), ...rows].join('\n');
    };

    const handleExport = () => {
        const csvData = convertToCSV(sortedInventoryList);
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'inventory_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url); // Clean up the URL object
    };

    // --- CRUD Actions ---
    const handleDelete = (id) => {
        showCustomConfirm('Are you sure you want to delete this document? This action cannot be undone.', async () => {
            try {
                await axios.delete(`${API_URL}/api/inventory/${id}`);
                showCustomAlert('Document deleted successfully!', 'Success');
                fetchInventory();
                setSelectedDocForPreview(null); // Clear preview if the deleted doc was previewed
            } catch (error) {
                console.error('Error deleting document:', error);
                showCustomAlert(`Failed to delete document: ${error.response ? error.response.data.message : error.message}`, 'Deletion Error');
            }
        }, 'Confirm Deletion');
    };

    const handleEdit = (doc) => {
        // Populate form fields with existing document data
        setDocumentNumber(doc.documentNumber.toString()); // Set document number
        setVehicleNumber(doc.vehicleNumber);
        setMake(doc.make);
        setModel(doc.model);
        setManufacturingYear(doc.manufacturingYear);
        setAssignedTo(doc.assignedTo);
        setAuthorizedBy(doc.authorizedBy);
        setInventoryDate(new Date(doc.inventoryDate).toISOString().split('T')[0]); // Format for date input
        setDocumentFileName(doc.documentName); // Show current document name
        setDocumentFile(null); // Clear actual file, user will re-select if changing

        setIsEditing(true); // Set edit mode
        setEditItemId(doc._id); // Store ID of item being edited
        setActiveTab('add'); // Switch to the add/edit tab
    };


    // Handler for row clicks in the main App component to trigger preview
    const handleTableDocumentClick = (doc) => {
        setSelectedDocForPreview(doc); // Set the document object for preview
        setActiveTab('view'); // Switch to the 'View Document' tab
    };

    return (
        <div className="min-h-screen bg-gray-100 flex flex-col items-center p-4 font-inter">
            {/* --- Top Banner --- */}
            <div className="w-full max-w-6xl bg-gradient-to-r from-blue-700 to-blue-500 text-white p-6 md:p-8 rounded-lg shadow-xl mb-8 flex items-center justify-center space-x-4">
                <img src="https://placehold.co/100x60/FFFFFF/000000?text=Vehicle+Doc" alt="Vehicle Document Icon" className="h-20 w-auto rounded-lg shadow-md" />
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">Inventory Management</h1>
            </div>

            {/* --- Main Layout: Left Pane (Form/Preview) & Right Pane (Search/List) --- */}
            <div className="w-full max-w-6xl flex flex-col md:flex-row gap-6 mb-8">
                {/* Left Pane (contains tabs for Add Form and Document Previewer) */}
                <div className="md:w-1/2 w-full bg-white p-4 rounded-lg shadow-lg flex flex-col"> {/* Changed to md:w-1/2, reduced padding, added flex flex-col */}
                    <div className="flex border-b-2 border-gray-200 mb-6">
                        <button
                            className={`flex-1 py-3 text-lg font-semibold rounded-t-lg transition-all duration-300
                                ${activeTab === 'add' ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            onClick={() => { setActiveTab('add'); setSelectedDocForPreview(null); resetForm(); }}
                        >
                            {isEditing ? 'Edit Inventory' : 'Add New Inventory'}
                        </button>
                        <button
                            className={`flex-1 py-3 text-lg font-semibold rounded-t-lg transition-all duration-300
                                ${activeTab === 'view' ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            onClick={() => setActiveTab('view')}
                        >
                            View Document
                        </button>
                    </div>

                    {/* Conditional rendering based on activeTab */}
                    {activeTab === 'add' && (
                        <div className="animate-fade-in flex-grow overflow-y-auto"> {/* Added flex-grow and overflow-y-auto for scrolling */}
                            <h2 className="text-2xl font-bold text-gray-800 mb-6">{isEditing ? 'Edit Inventory Document' : 'Add New Inventory Document'}</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Left Column */}
                                    <div className="space-y-4">
                                        <div>
                                            <label htmlFor="documentNumber" className="block text-gray-700 text-sm font-bold mb-2">Document Number</label>
                                            <input
                                                type="number" // Changed to type number
                                                id="documentNumber"
                                                value={documentNumber}
                                                onChange={(e) => setDocumentNumber(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., 1, 2, 3..."
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="vehicleNumber" className="block text-gray-700 text-sm font-bold mb-2">Vehicle Number</label>
                                            <input
                                                type="text"
                                                id="vehicleNumber"
                                                value={vehicleNumber}
                                                onChange={handleVehicleNumberChange}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., PJ-0800"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="assignedTo" className="block text-gray-700 text-sm font-bold mb-2">Assigned To</label>
                                            <input
                                                type="text"
                                                id="assignedTo"
                                                value={assignedTo}
                                                onChange={(e) => setAssignedTo(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., John Doe"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="inventoryDate" className="block text-gray-700 text-sm font-bold mb-2">Inventory Date</label>
                                            <input
                                                type="date"
                                                id="inventoryDate"
                                                value={inventoryDate}
                                                onChange={(e) => setInventoryDate(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="documentFile" className="block text-gray-700 text-sm font-bold mb-2">Inventory Document (PDF, JPG, PNG)</label>
                                            <input
                                                type="file"
                                                id="documentFileInput"
                                                onChange={handleFileChange}
                                                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 rounded-md focus:outline-none focus:shadow-outline"
                                            />
                                            {documentFileName && (
                                                <p className="mt-2 text-sm text-gray-600">Current document: {documentFileName}</p>
                                            )}
                                        </div>
                                    </div>
                                    {/* Right Column */}
                                    <div className="space-y-4">
                                        <div>
                                            <label htmlFor="make" className="block text-gray-700 text-sm font-bold mb-2">Make</label>
                                            <input
                                                type="text"
                                                id="make"
                                                value={make}
                                                onChange={(e) => setMake(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., Toyota"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="model" className="block text-gray-700 text-sm font-bold mb-2">Model</label>
                                            <input
                                                type="text"
                                                id="model"
                                                value={model}
                                                onChange={(e) => setModel(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., Camry"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="manufacturingYear" className="block text-gray-700 text-sm font-bold mb-2">Manufacturing Year</label>
                                            <input
                                                type="number"
                                                id="manufacturingYear"
                                                value={manufacturingYear}
                                                onChange={(e) => setManufacturingYear(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., 2020"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="authorizedBy" className="block text-gray-700 text-sm font-bold mb-2">Authorized By</label>
                                            <input
                                                type="text"
                                                id="authorizedBy"
                                                value={authorizedBy}
                                                onChange={(e) => setAuthorizedBy(e.target.value)}
                                                required
                                                className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                                placeholder="e.g., Jane Smith"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="submit"
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md focus:outline-none focus:shadow-outline transition-colors duration-200"
                                >
                                    {isEditing ? 'Update Document' : 'Add Document'}
                                </button>
                                {isEditing && (
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="w-full bg-gray-400 hover:bg-gray-500 text-white font-bold py-2 px-4 rounded-md mt-2 focus:outline-none focus:shadow-outline transition-colors duration-200"
                                    >
                                        Cancel Edit
                                    </button>
                                )}
                            </form>
                        </div>
                    )}

                    {activeTab === 'view' && (
                        <div className="animate-fade-in flex flex-col flex-grow"> {/* Removed min-h, added flex flex-col flex-grow */}
                            <DocumentViewer documentData={selectedDocForPreview} />
                        </div>
                    )}
                </div>

                {/* Right Pane (Search and Inventory List) */}
                <div className="md:w-1/2 w-full bg-white p-6 rounded-lg shadow-lg"> {/* Changed to md:w-1/2 for wider table */}
                    {/* Search container */}
                    <div className="mb-8">
                        <h2 className="text-2xl font-bold text-gray-800 mb-6">Search Inventory</h2>
                        {searchCriteria.map((criteria, index) => (
                            <div key={index} className="flex flex-col md:flex-row items-center gap-2 mb-3">
                                <select
                                    name="field"
                                    value={criteria.field}
                                    onChange={(e) => handleSearchCriteriaChange(index, 'field', e.target.value)}
                                    className="flex-1 min-w-[150px] shadow border rounded py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                >
                                    {searchOptions.map(option => (
                                        <option key={option.value} value={option.value}>{option.label}</option>
                                    ))}
                                </select>
                                <input
                                    type={criteria.field === 'documentNumber' ? 'number' : 'text'} // Dynamic input type
                                    name="value"
                                    placeholder={`Search by ${searchOptions.find(opt => opt.value === criteria.field)?.label.toLowerCase()}...`}
                                    value={criteria.value}
                                    onChange={(e) => handleSearchCriteriaChange(index, 'value', e.target.value)}
                                    className="flex-2 min-w-[180px] shadow appearance-none border rounded py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                                />
                                {searchCriteria.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveSearchRow(index)}
                                        className="bg-red-500 hover:bg-red-600 text-white p-2 rounded-md focus:outline-none focus:shadow-outline transition-colors duration-200 flex-shrink-0"
                                    >
                                        &times;
                                    </button>
                                )}
                                {index === searchCriteria.length - 1 && (
                                    <button
                                        type="button"
                                        onClick={handleAddSearchRow}
                                        className="bg-green-500 hover:bg-green-600 text-white p-2 rounded-md focus:outline-none focus:shadow-outline transition-colors duration-200 flex-shrink-0"
                                    >
                                        +
                                    </button>
                                )}
                            </div>
                        ))}

                        <div className="flex flex-col md:flex-row items-center gap-2 mt-4 mb-6">
                            <label className="text-gray-700 text-sm font-bold whitespace-nowrap">Date Range:</label>
                            <input
                                type="date"
                                name="startDate"
                                value={startDate}
                                onChange={handleDateRangeChange}
                                className="flex-1 shadow appearance-none border rounded py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                            />
                            <input
                                type="date"
                                name="endDate"
                                value={endDate}
                                onChange={handleDateRangeChange}
                                className="flex-1 shadow appearance-none border rounded py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-blue-400 rounded-md"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={fetchInventory}
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-md focus:outline-none focus:shadow-outline transition-colors duration-200"
                        >
                            Apply Search
                        </button>
                    </div>

                    {/* Inventory List Display */}
                    <h2 className="text-2xl font-bold text-gray-800 mb-4">Inventory Document List</h2>
                    <button
                        onClick={handleExport}
                        className="mb-4 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-md shadow-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-75"
                    >
                        Export as Spreadsheet (CSV)
                    </button>
                    <div className="overflow-x-auto rounded-lg shadow-lg border border-gray-200">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-800 text-white">
                                <tr>
                                    <th
                                        onClick={() => requestSort('documentNumber')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Doc No.{getSortIndicator('documentNumber')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('vehicleNumber')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Vehicle Number{getSortIndicator('vehicleNumber')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('make')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Make{getSortIndicator('make')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('model')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Model{getSortIndicator('model')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('manufacturingYear')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Year{getSortIndicator('manufacturingYear')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('assignedTo')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Assigned To{getSortIndicator('assignedTo')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('authorizedBy')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Authorized By{getSortIndicator('authorizedBy')}
                                    </th>
                                    <th
                                        onClick={() => requestSort('uploadDate')}
                                        className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider cursor-pointer"
                                    >
                                        Upload Date{getSortIndicator('uploadDate')}
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {sortedInventoryList.length > 0 ? (
                                    sortedInventoryList.map(doc => (
                                        <tr key={doc._id} onClick={() => handleTableDocumentClick(doc)} className="hover:bg-gray-50 transition-colors duration-150 cursor-pointer">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{doc.documentNumber}</td> {/* Display document number */}
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{doc.vehicleNumber}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{doc.make}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{doc.model}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{doc.manufacturingYear}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{doc.assignedTo}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{doc.authorizedBy}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{new Date(doc.uploadDate).toLocaleDateString()}</td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleEdit(doc); }}
                                                    className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-yellow-500 hover:bg-yellow-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-400 mr-2 transition-colors duration-200"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDelete(doc._id); }}
                                                    className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-red-500 hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-400 transition-colors duration-200"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="9" className="px-4 py-4 text-center text-gray-500">No documents found.</td> {/* Adjusted colspan */}
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Custom Confirmation/Alert Modal */}
            <ConfirmationModal
                show={showModal}
                title={modalContent.title}
                message={modalContent.message}
                onConfirm={modalContent.onConfirm}
                onCancel={modalContent.onCancel}
                type={modalContent.type}
            />
        </div>
    );
}

export default App;
