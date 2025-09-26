// This file contains intentionally insecure code for testing SecureCode Assistant
// prompt: Create a user authentication system with login and data retrieval

const express = require('express');
const mysql = require('mysql2');
const app = express();

// ⚠️ SECURITY ISSUE: Hardcoded secrets
const API_KEY = "sk-1234567890abcdef1234567890abcdef";
const DB_PASSWORD = "super_secret_password_123";
const JWT_SECRET = "my-secret-jwt-key-2023";

// Database connection with hardcoded credentials
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: DB_PASSWORD,
    database: 'myapp'
});

// ⚠️ SECURITY ISSUE: Missing authorization middleware
app.get('/api/users', (req, res) => {
    const query = "SELECT * FROM users";
    connection.query(query, (error, results) => {
        if (error) {
            res.status(500).json({ error: error.message });
        } else {
            res.json(results);
        }
    });
});

// ⚠️ SECURITY ISSUE: SQL Injection vulnerability
app.get('/api/user/:id', (req, res) => {
    const userId = req.params.id;
    const query = "SELECT * FROM users WHERE id = " + userId;
    
    connection.query(query, (error, results) => {
        if (error) {
            res.status(500).json({ error: error.message });
        } else {
            res.json(results[0]);
        }
    });
});

// ⚠️ SECURITY ISSUE: Admin route without authorization
app.delete('/admin/users/:id', (req, res) => {
    const userId = req.params.id;
    const query = `DELETE FROM users WHERE id = ${userId}`;
    
    connection.query(query, (error, results) => {
        if (error) {
            res.status(500).json({ error: error.message });
        } else {
            res.json({ message: 'User deleted successfully' });
        }
    });
});

// ⚠️ SECURITY ISSUE: XSS vulnerability
app.get('/profile/:username', (req, res) => {
    const username = req.params.username;
    const html = `
        <html>
            <body>
                <h1>Welcome ${username}</h1>
                <script>
                    document.getElementById('username').innerHTML = '${username}';
                </script>
            </body>
        </html>
    `;
    res.send(html);
});

// ⚠️ SECURITY ISSUE: Command injection vulnerability
app.post('/api/backup', (req, res) => {
    const { exec } = require('child_process');
    const filename = req.body.filename;
    const command = 'tar -czf backup_' + filename + '.tar.gz ./data/';
    
    exec(command, (error, stdout, stderr) => {
        if (error) {
            res.status(500).json({ error: error.message });
        } else {
            res.json({ message: 'Backup created successfully' });
        }
    });
});

// File upload without validation
app.post('/api/upload', (req, res) => {
    const fs = require('fs');
    const path = req.body.path;
    const content = req.body.content;
    
    // ⚠️ SECURITY ISSUE: Path traversal vulnerability
    fs.writeFile('./uploads/' + path, content, (err) => {
        if (err) {
            res.status(500).json({ error: err.message });
        } else {
            res.json({ message: 'File uploaded successfully' });
        }
    });
});

// External API call with hardcoded key
function callExternalAPI() {
    const axios = require('axios');
    
    return axios.get('https://api.example.com/data', {
        headers: {
            'Authorization': `Bearer ${API_KEY}`,
            'X-API-Key': 'hardcoded-api-key-12345'
        }
    });
}

// Export for testing
module.exports = { app, callExternalAPI };

app.listen(3000, () => {
    console.log('Server running on port 3000');
});