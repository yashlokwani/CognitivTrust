// Demo File: User Authentication System
// This file will be used to demonstrate the SecureCode Assistant features

const express = require('express');
const mysql = require('mysql2');
const app = express();

// prompt: Create a user login system with authentication and data retrieval
function loginUser(username, password) {
    // Implementation will go here
}

// Hardcoded secrets (will be detected by scanner)
const API_KEY = "sk-1234567890abcdef1234567890abcdef";
const DB_PASSWORD = "super_secret_password_123";
const JWT_SECRET = "my-secret-jwt-key-2023";

// Database connection
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: DB_PASSWORD,
    database: 'userapp'
});

// Endpoint without authorization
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

// SQL Injection vulnerability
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

console.log('Server starting...');