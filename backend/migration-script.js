// migration-script.js

// Load environment variables (make sure your .env file is in the same directory as this script, or adjust path)
require('dotenv').config();

const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid'); // For generating UUIDs

// --- MongoDB Connection URI ---
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/vehicle_docs';

// --- Define the Inventory Schema (must match your server.js schema for consistency) ---
const inventorySchema = new mongoose.Schema({
    documentId: { type: String, required: true, unique: true, default: uuidv4, index: true },
    documentNumber: { type: Number, required: true, unique: true, index: true }, // Now required and unique
    vehicleNumber: { type: String, required: true, unique: true, set: (v) => v.toUpperCase(), index: true },
    make: { type: String, required: true, lowercase: true },
    model: { type: String, required: true, lowercase: true },
    manufacturingYear: { type: Number, required: true },
    assignedTo: { type: String, required: true, lowercase: true },
    authorizedBy: { type: String, required: true, lowercase: true },
    documentName: { type: String, required: true },
    documentPath: { type: String, required: true },
    uploadDate: { type: Date, default: Date.now },
    inventoryDate: { type: Date, required: true }
});

const Inventory = mongoose.model('Inventory', inventorySchema);

// --- Migration Function ---
async function runMigration() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('MongoDB connected for migration.');

        // Find documents that do not have a documentNumber field, ordered by uploadDate to give a logical sequence
        const documentsToUpdate = await Inventory.find({ documentNumber: { $exists: false } }).sort({ uploadDate: 1 });

        if (documentsToUpdate.length === 0) {
            console.log('No existing documents found without a documentNumber. Migration not needed for old data.');
            mongoose.disconnect();
            return;
        }

        console.log(`Found ${documentsToUpdate.length} documents to update...`);

        // Determine the starting number for the migration
        // Find the highest existing documentNumber to ensure we start after it
        const lastExistingDocument = await Inventory.findOne().sort({ documentNumber: -1 }).limit(1);
        // Fix: Ensure lastExistingDocument.documentNumber is treated as 0 if it's null/undefined
        let currentSequentialNumber = lastExistingDocument ? (lastExistingDocument.documentNumber || 0) + 1 : 1;

        for (const doc of documentsToUpdate) {
            // Assign documentNumber
            doc.documentNumber = currentSequentialNumber;

            // Ensure documentId exists (though schema default should handle new ones, this covers older ones)
            if (!doc.documentId) {
                doc.documentId = uuidv4();
            }

            // Set inventoryDate if it's missing (using uploadDate as a fallback)
            if (!doc.inventoryDate) {
                doc.inventoryDate = doc.uploadDate || new Date(); // Use uploadDate if available, otherwise current date
            }

            try {
                await doc.save(); // Save the document with the new numbers
                console.log(`Updated document _id: ${doc._id} with documentNumber: ${doc.documentNumber} and documentId: ${doc.documentId}`);
                currentSequentialNumber++; // Increment for the next document
            } catch (saveError) {
                console.error(`Error saving document _id: ${doc._id}: ${saveError.message}`);
                // Handle duplicate key errors specifically for documentNumber or documentId
                if (saveError.code === 11000 && saveError.keyPattern) {
                    if (saveError.keyPattern.documentNumber) {
                        console.error(`  -> Duplicate documentNumber (${doc.documentNumber}) encountered. Skipping this document.`);
                    } else if (saveError.keyPattern.documentId) {
                        console.error(`  -> Duplicate documentId (${doc.documentId}) encountered. This is highly unlikely for UUIDs.`);
                    }
                }
                // Do not increment currentSequentialNumber if save failed due to a duplicate documentNumber
                // This ensures the next attempt uses the same (or re-evaluated) number
                if (!(saveError.code === 11000 && saveError.keyPattern && saveError.keyPattern.documentNumber)) {
                    currentSequentialNumber++; // Only increment if not a duplicate documentNumber issue
                }
            }
        }

        console.log('Migration completed successfully!');
    } catch (error) {
        console.error('Overall migration failed:', error);
    } finally {
        mongoose.disconnect();
        console.log('MongoDB disconnected.');
    }
}

// Run the migration
runMigration();
