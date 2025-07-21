// server.js

// Load environment variables from .env file
require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const mongoose = require('mongoose');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid'); // To generate unique IDs for file names

const app = express();
const PORT = process.env.PORT || 5000; // Use environment variable for PORT

// --- MongoDB Connection ---
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/vehicle_docs'; // Use environment variable
mongoose.connect(MONGODB_URI)
    .then(() => console.log('MongoDB connected successfully!'))
    .catch(err => console.error('MongoDB connection error:', err));

// --- Mongoose Schema and Model for Inventory Documents ---
// This defines the structure of your main inventory documents in MongoDB
const inventorySchema = new mongoose.Schema({
    documentId: { type: String, required: true, unique: true, default: uuidv4, index: true },
    // documentNumber is now manually provided, required, and unique
    documentNumber: { type: Number, required: true, unique: true, index: true },
    vehicleNumber: { type: String, required: true, unique: true, set: (v) => v.toUpperCase(), index: true },
    make: { type: String, required: true, lowercase: true },
    model: { type: String, required: true, lowercase: true },
    manufacturingYear: { type: Number, required: true },
    assignedTo: { type: String, required: true, lowercase: true },
    authorizedBy: { type: String, required: true, lowercase: true },
    documentName: { type: String, required: true },
    documentPath: { type: String, required: true },
    uploadDate: { type: Date, default: Date.now }, // Auto-generated timestamp for when the document was uploaded
    inventoryDate: { type: Date, required: true } // Date when inventory was officially taken/recorded
});

const Inventory = mongoose.model('Inventory', inventorySchema); // 'Inventory' will be the collection name

// --- Mongoose Schema and Model for Vehicle Details (for auto-fill) ---
const vehicleDetailSchema = new mongoose.Schema({
    vehicleNumber: { type: String, required: true, unique: true, set: (v) => v.toUpperCase(), index: true },
    make: { type: String, required: true, lowercase: true },
    model: { type: String, required: true, lowercase: true },
    manufacturingYear: { type: Number, required: true },
});

const VehicleDetail = mongoose.model('VehicleDetail', vehicleDetailSchema); // 'VehicleDetail' will be the collection name

// --- Middleware ---
app.use(cors());
app.use(express.json()); // To parse JSON bodies

// --- Multer Configuration for File Uploads ---
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Create the uploads directory if it doesn't exist
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR);
    console.log(`Created uploads directory: ${UPLOADS_DIR}`);
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOADS_DIR); // The directory where files will be saved
    },
    filename: function (req, file, cb) {
        // Create a unique filename using uuidv4
        const uniqueFilename = uuidv4() + path.extname(file.originalname);
        cb(null, uniqueFilename);
    }
});

// Configure Multer to accept files with the field name 'document'
const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        // Allow PDF, JPG, PNG files
        if (file.mimetype === 'application/pdf' || file.mimetype === 'image/jpeg' || file.mimetype === 'image/png') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF, JPG, and PNG files are allowed!'), false);
        }
    }
});

// Serve static uploaded files (e.g., PDFs, images)
app.use('/uploads', express.static(UPLOADS_DIR));

// --- API Endpoints ---

// NEW: Endpoint to get the last (highest) document number
app.get('/api/inventory/last-document-number', async (req, res) => {
    try {
        const lastDocument = await Inventory.findOne().sort({ documentNumber: -1 }).limit(1);
        const lastNumber = lastDocument ? lastDocument.documentNumber : 0;
        res.status(200).json({ lastDocumentNumber: lastNumber });
    } catch (error) {
        console.error('Error fetching last document number:', error);
        res.status(500).json({ message: 'Server error: Could not fetch last document number.', error: error.message });
    }
});

// Endpoint to seed initial vehicle details into MongoDB
app.post('/api/vehicle-details-seed', async (req, res) => {
    const initialVehicleData = [
        { vehicleNumber: "PJ-0800", make: "Toyota", model: "Camry", manufacturingYear: 2020 },
        { vehicleNumber: "XYZ-1234", make: "Honda", model: "Civic", manufacturingYear: 2022 },
        { vehicleNumber: "ABC-5678", make: "Ford", model: "F-150", manufacturingYear: 2018 },
    ];

    try {
        const result = await Promise.all(initialVehicleData.map(async (data) => {
            return await VehicleDetail.findOneAndUpdate(
                { vehicleNumber: data.vehicleNumber.toUpperCase() },
                { $set: {
                    make: data.make.toLowerCase(),
                    model: data.model.toLowerCase(),
                    manufacturingYear: data.manufacturingYear
                }},
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
        }));
        res.status(200).json({ message: 'Vehicle details seeded/updated successfully!', details: result });
    } catch (error) {
        console.error('Error seeding vehicle details:', error);
        res.status(500).json({ message: 'Server error: Could not seed vehicle details.', error: error.message });
    }
});


// GET: Retrieve vehicle details from MongoDB for auto-fill
app.get('/api/vehicle-details/:vehicleNumber', async (req, res) => {
    try {
        const vehicleNumber = req.params.vehicleNumber.toUpperCase();
        const details = await VehicleDetail.findOne({ vehicleNumber: vehicleNumber });
        if (details) {
            res.status(200).json(details);
        } else {
            res.status(404).json({ message: 'Vehicle details not found.' });
        }
    }
    catch (error) {
        console.error('Error fetching vehicle details from DB:', error);
        res.status(500).json({ message: 'Server error: Could not retrieve vehicle details.', error: error.message });
    }
});


// POST: Add a new inventory document
app.post('/api/inventory', upload.single('document'), async (req, res) => {
    try {
        const { vehicleNumber, make, model, manufacturingYear, assignedTo, authorizedBy, documentName, inventoryDate, documentNumber } = req.body;

        if (!req.file) {
            return res.status(400).json({ message: 'Document file is required.' });
        }
        // Validate documentNumber
        const parsedDocumentNumber = parseInt(documentNumber);
        if (isNaN(parsedDocumentNumber) || parsedDocumentNumber <= 0) {
            return res.status(400).json({ message: 'Document Number must be a positive integer.' });
        }

        const newRecord = new Inventory({
            documentNumber: parsedDocumentNumber, // Use the manually provided sequential number
            vehicleNumber: vehicleNumber, // Mongoose setter handles uppercase conversion
            make: make.toLowerCase(),
            model: model.toLowerCase(),
            manufacturingYear: parseInt(manufacturingYear),
            assignedTo: assignedTo.toLowerCase(),
            authorizedBy: authorizedBy.toLowerCase(),
            documentName: documentName,
            documentPath: `/uploads/${req.file.filename}`,
            inventoryDate: new Date(inventoryDate)
        });

        const savedRecord = await newRecord.save();
        res.status(201).json(savedRecord);
    } catch (error) {
        console.error('Error adding new inventory document:', error);
        if (req.file) {
            fs.unlink(req.file.path, (unlinkErr) => {
                if (unlinkErr) console.error('Error deleting orphaned file:', unlinkErr);
            });
        }
        // Check for duplicate vehicleNumber or documentId or documentNumber
        if (error.code === 11000 && error.keyPattern) {
            if (error.keyPattern.vehicleNumber) {
                return res.status(409).json({ message: 'Vehicle Number already exists. Please use a unique number.' });
            }
            if (error.keyPattern.documentId) {
                return res.status(409).json({ message: 'A document with this Document ID already exists (UUID clash). Please try again.' });
            }
            if (error.keyPattern.documentNumber) {
                return res.status(409).json({ message: 'A document with this sequential Document Number already exists. Please use a unique number.' });
            }
        }
        res.status(500).json({ message: 'Server error: Could not save document details.', error: error.message });
    }
});

// GET: Search and retrieve inventory documents
app.get('/api/inventory', async (req, res) => {
    try {
        const { vehicleNumber, make, model, assignedTo, authorizedBy, startDate, endDate, documentId, documentNumber } = req.query;
        let query = {};

        if (vehicleNumber) {
            query.vehicleNumber = { $regex: vehicleNumber.toUpperCase(), $options: 'i' };
        }
        if (make) {
            query.make = { $regex: make, $options: 'i' };
        }
        if (model) {
            query.model = { $regex: model, $options: 'i' };
        }
        if (assignedTo) {
            query.assignedTo = { $regex: assignedTo, $options: 'i' };
        }
        if (authorizedBy) {
            query.authorizedBy = { $regex: authorizedBy, $options: 'i' };
        }
        if (startDate && endDate) {
            query.uploadDate = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }
        if (documentId) {
            query.documentId = { $regex: documentId, $options: 'i' };
        }
        if (documentNumber) { // Allow searching by sequential document number
            query.documentNumber = parseInt(documentNumber);
            if (isNaN(query.documentNumber)) {
                return res.status(400).json({ message: 'Document Number must be a valid number.' });
            }
        }

        const inventory = await Inventory.find(query).sort({ uploadDate: -1 });

        res.json(inventory);
    } catch (error) {
        console.error('Error searching inventory documents:', error);
        res.status(500).json({ message: 'Server error: Could not retrieve documents.', error: error.message });
    }
});

// GET: Serve the document file (for viewing)
app.get('/api/documents/view/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(UPLOADS_DIR, filename);

    if (fs.existsSync(filePath)) {
        const ext = path.extname(filename).toLowerCase();
        let contentType = 'application/octet-stream';
        if (ext === '.pdf') {
            contentType = 'application/pdf';
        } else if (ext === '.jpg' || ext === '.jpeg') {
            contentType = 'image/jpeg';
        } else if (ext === '.png') {
            contentType = 'image/png';
        }
        res.setHeader('Content-Type', contentType);
        res.sendFile(filePath);
    } else {
        res.status(404).send('File not found.');
    }
});

// PUT (Update) inventory item by ID
app.put('/api/inventory/:id', upload.single('document'), async (req, res) => {
    try {
        const { vehicleNumber, make, model, manufacturingYear, assignedTo, authorizedBy, documentName, inventoryDate, documentNumber } = req.body;

        const updatedData = {
            vehicleNumber: vehicleNumber ? vehicleNumber : undefined, // Mongoose setter handles uppercase
            make: make ? make.toLowerCase() : undefined,
            model: model ? model.toLowerCase() : undefined,
            manufacturingYear: manufacturingYear ? parseInt(manufacturingYear) : undefined,
            assignedTo: assignedTo ? assignedTo.toLowerCase() : undefined,
            authorizedBy: authorizedBy ? authorizedBy.toLowerCase() : undefined,
            documentName: documentName || undefined,
            inventoryDate: inventoryDate ? new Date(inventoryDate) : undefined
        };

        // If documentNumber is provided, parse and update it
        if (documentNumber !== undefined) {
            const parsedDocumentNumber = parseInt(documentNumber);
            if (isNaN(parsedDocumentNumber) || parsedDocumentNumber <= 0) {
                return res.status(400).json({ message: 'Document Number must be a positive integer.' });
            }
            updatedData.documentNumber = parsedDocumentNumber;
        }


        Object.keys(updatedData).forEach(key => updatedData[key] === undefined && delete updatedData[key]);

        if (req.file) {
            const oldItem = await Inventory.findById(req.params.id);
            if (oldItem && oldItem.documentPath) {
                const oldFilePath = path.join(__dirname, oldItem.documentPath);
                if (fs.existsSync(oldFilePath)) {
                    fs.unlinkSync(oldFilePath);
                }
            }
            updatedData.documentPath = `/uploads/${req.file.filename}`;
            if (!documentName) {
                updatedData.documentName = req.file.originalname;
            }
        }

        const updatedItem = await Inventory.findByIdAndUpdate(
            req.params.id,
            updatedData,
            { new: true, runValidators: true }
        );

        if (!updatedItem) {
            return res.status(404).json({ message: 'Item not found' });
        }
        res.status(200).json(updatedItem);
    } catch (error) {
        console.error('Error updating inventory item:', error);
        if (req.file) {
             fs.unlink(req.file.path, (unlinkErr) => {
                if (unlinkErr) console.error('Error deleting orphaned file during update rollback:', unlinkErr);
            });
        }
        if (error.code === 11000 && error.keyPattern) {
            if (error.keyPattern.vehicleNumber) {
                return res.status(409).json({ message: 'Vehicle Number already exists for another item.' });
            }
            if (error.keyPattern.documentId) {
                return res.status(409).json({ message: 'A document with this Document ID already exists (UUID clash). Please try again.' });
            }
            if (error.keyPattern.documentNumber) {
                return res.status(409).json({ message: 'A document with this sequential Document Number already exists. Please use a unique number.' });
            }
        }
        res.status(500).json({ message: 'Server error: Could not update document details.', error: error.message });
    }
});

// DELETE inventory item by ID
app.delete('/api/inventory/:id', async (req, res) => {
    try {
        const deletedItem = await Inventory.findByIdAndDelete(req.params.id);

        if (!deletedItem) {
            return res.status(404).json({ message: 'Item not found' });
        }

        if (deletedItem.documentPath) {
            const filePath = path.join(__dirname, deletedItem.documentPath);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
        res.status(200).json({ message: 'Item deleted successfully' });
    } catch (error) {
        console.error('Error deleting inventory item:', error);
        res.status(500).json({ message: 'Server error: Could not delete document.', error: error.message });
    }
});


// --- Serve Frontend ---
app.use(express.static(path.join(__dirname, '../frontend/build')));

// All other GET requests not handled by the API will be redirected to the React app
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
});


// Start the server
app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
});
