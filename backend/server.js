require('dotenv').config();

const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const mongoose = require('mongoose');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// --- MongoDB Connection ---
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/vehicle_docs';
mongoose.connect(MONGODB_URI)
    .then(async () => {
        console.log('MongoDB connected successfully!');
        try {
            const adminExists = await User.findOne({ username: 'admin' });
            if (!adminExists) {
                const hashedPassword = await bcrypt.hash('admin123', 10);
                const defaultAdmin = new User({
                    username: 'admin',
                    password: hashedPassword,
                    fullName: 'System Administrator',
                    email: 'admin@system.com',
                    role: 'admin'
                });
                await defaultAdmin.save();
                console.log('Default admin created: admin / admin123');
            }
        } catch (error) {
            console.error('Error creating default admin:', error);
        }
    })
    .catch(err => console.error('MongoDB connection error:', err));

// --- Schemas & Models ---

const inventorySchema = new mongoose.Schema({
    documentId: { type: String, required: true, unique: true, default: uuidv4, index: true },
    documentNumber: { type: Number, required: true, unique: true, index: true }, // Keep this unique
    vehicleNumber: { type: String, required: true, set: (v) => v.toUpperCase(), index: true }, // REMOVED unique: true here
    make: { type: String, required: true, lowercase: true },
    model: { type: String, required: true, lowercase: true },
    manufacturingYear: { type: Number, required: true },
    assignedTo: { type: String, required: true, lowercase: true },
    authorizedBy: { type: String, required: true, lowercase: true },
    handedOverBy: { type: String, required: true, lowercase: true },
    takenOverBy: { type: String, required: true, lowercase: true },
    documentName: { type: String, required: true },
    documentPath: { type: String, required: true },
    uploadDate: { type: Date, default: Date.now },
    inventoryDate: { type: Date, required: true }
});

const vehicleDetailSchema = new mongoose.Schema({
    vehicleNumber: { type: String, required: true, unique: true, set: (v) => v.toUpperCase(), index: true },
    make: { type: String, required: true, lowercase: true },
    model: { type: String, required: true, lowercase: true },
    manufacturingYear: { type: Number, required: true },
});

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    lastLogin: { type: Date }
});

const Inventory = mongoose.model('Inventory', inventorySchema);
const VehicleDetail = mongoose.model('VehicleDetail', vehicleDetailSchema);
const User = mongoose.model('User', userSchema);

// --- Middleware ---
app.use(cors());
app.use(express.json());

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Access token required' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: 'Invalid or expired token' });
        req.user = user;
        next();
    });
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
    next();
};

// --- File Handling ---
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => cb(null, uuidv4() + path.extname(file.originalname))
});

const upload = multer({
    storage: storage,
    fileFilter: (req, file, cb) => {
        const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error('Only PDF, JPG, and PNG allowed!'), false);
    }
});

// Important: Serve static files so React can display them in the Document View tab
app.use('/uploads', express.static(UPLOADS_DIR));

// --- Auth & User Management Routes ---

app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username: username.toLowerCase() });
        if (!user || !user.isActive || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        user.lastLogin = new Date();
        await user.save();
        const token = jwt.sign(
            { id: user._id, username: user.username, role: user.role, fullName: user.fullName },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        res.json({ token, user: { id: user._id, username: user.username, role: user.role, fullName: user.fullName } });
    } catch (error) {
        res.status(500).json({ message: 'Login error' });
    }
});

app.post('/api/auth/register', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { username, password, fullName, email, role } = req.body;
        const existingUser = await User.findOne({ $or: [{ username: username.toLowerCase() }, { email: email.toLowerCase() }] });
        if (existingUser) return res.status(409).json({ message: 'User already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({ username: username.toLowerCase(), password: hashedPassword, fullName, email: email.toLowerCase(), role: role || 'user' });
        await newUser.save();
        res.status(201).json({ message: 'User registered' });
    } catch (error) {
        res.status(500).json({ message: 'Registration error' });
    }
});

app.get('/api/auth/users', authenticateToken, requireAdmin, async (req, res) => {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
});

app.put('/api/auth/users/:id/status', authenticateToken, requireAdmin, async (req, res) => {
    const { isActive } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true }).select('-password');
    res.json(user);
});

// --- Dashboard & Vehicle Helper Routes ---

app.get('/api/inventory/stats', authenticateToken, async (req, res) => {
    try {
        const totalDocuments = await Inventory.countDocuments();
        const makeStats = await Inventory.aggregate([{ $group: { _id: "$make", count: { $sum: 1 } } }]);
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const dailyStats = await Inventory.aggregate([
            { $match: { uploadDate: { $gte: sevenDaysAgo } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$uploadDate" } }, count: { $sum: 1 } } },
            { $sort: { "_id": 1 } }
        ]);
        res.json({ totalDocuments, makeStats, dailyStats });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching stats' });
    }
});

app.get('/api/vehicle-details/:vehicleNumber', authenticateToken, async (req, res) => {
    try {
        const details = await VehicleDetail.findOne({ vehicleNumber: req.params.vehicleNumber.toUpperCase() });
        if (details) res.json(details);
        else res.status(404).json({ message: 'Vehicle not found' });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching vehicle details' });
    }
});

// --- Inventory API Endpoints ---

app.get('/api/inventory/last-document-number', authenticateToken, async (req, res) => {
    const lastDoc = await Inventory.findOne().sort({ documentNumber: -1 });
    res.json({ lastDocumentNumber: lastDoc ? lastDoc.documentNumber : 0 });
});

app.post('/api/inventory', authenticateToken, upload.single('document'), async (req, res) => {
    try {
        const data = req.body;

        // Ensure data types are correct before saving
        const newRecord = new Inventory({
            documentNumber: parseInt(data.documentNumber),
            vehicleNumber: data.vehicleNumber,
            entryDate: data.entryDate,
            inventoryDate: new Date(data.inventoryDate),
            make: data.make.toLowerCase(),
            model: data.model.toLowerCase(),
            manufacturingYear: parseInt(data.manufacturingYear),
            assignedTo: data.assignedTo.toLowerCase(),
            takenOverBy: data.takenOverBy.toLowerCase(),
            handedOverBy: data.handedOverBy.toLowerCase(), // Use the updated name here
            authorizedBy: data.authorizedBy.toLowerCase(),
            documentPath: `/uploads/${req.file.filename}`,
            documentName: req.file.originalname
        });

        await newRecord.save();
        res.status(201).json(newRecord);
    } catch (error) {
        console.error("Database Save Error:", error);
        if (req.file) fs.unlinkSync(req.file.path);
        // Send the specific error back to the frontend
        res.status(500).json({ message: error.message });
    }
});
app.get('/api/inventory', authenticateToken, async (req, res) => {
    try {
        const { startDate, endDate, searchCriteria } = req.query;
        let query = {};

        if (searchCriteria) {
            const criteria = JSON.parse(searchCriteria);
            const andConditions = criteria
                .filter(c => c.value)
                .map(c => (c.field === 'documentNumber' ? { [c.field]: parseInt(c.value) } : { [c.field]: { $regex: c.value, $options: 'i' } }));
            if (andConditions.length > 0) query.$and = andConditions;
        }

        if (startDate || endDate) {
            query.uploadDate = {};
            if (startDate) query.uploadDate.$gte = new Date(startDate);
            if (endDate) query.uploadDate.$lte = new Date(endDate);
        }

        const items = await Inventory.find(query).sort({ uploadDate: -1 });
        res.json(items);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

app.get('/api/documents/view/:filename', (req, res) => {
    const filePath = path.join(UPLOADS_DIR, req.params.filename);
    if (fs.existsSync(filePath)) {
        const ext = path.extname(req.params.filename).toLowerCase();
        const contentType = ext === '.pdf' ? 'application/pdf' : 'image/jpeg';
        res.setHeader('Content-Type', contentType);
        res.sendFile(filePath);
    } else {
        res.status(404).send('File not found');
    }
});

app.delete('/api/inventory/:id', authenticateToken, async (req, res) => {
    try {
        const item = await Inventory.findByIdAndDelete(req.params.id);
        if (item && item.documentPath) {
            const fullPath = path.join(__dirname, item.documentPath);
            if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        }
        res.json({ message: 'Deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Delete error' });
    }
});

// --- Frontend Serving ---
app.use(express.static(path.join(__dirname, '../frontend/build')));
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));