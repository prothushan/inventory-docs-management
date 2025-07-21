const express = require('express');
const app = express();
const PORT = 5000; // Use your desired port

// Simple root route
app.get('/', (req, res) => {
    res.send('Hello from simple backend!');
});

// Start the server
app.listen(PORT, () => {
    console.log(`Simple backend server is running on http://localhost:${PORT}`);
});