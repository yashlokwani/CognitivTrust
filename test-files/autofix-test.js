// Test file for auto-fix functionality
// This file contains hardcoded secrets that should be auto-fixable

const express = require('express');
const app = express();

// ⚠️ These hardcoded secrets should be auto-fixable:
const API_KEY = "sk-1234567890abcdef1234567890abcdef";
const DB_PASSWORD = "super_secret_password_123";
const JWT_SECRET = "my-secret-jwt-key-2023";

// Database connection
const mysql = require('mysql2');
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: DB_PASSWORD,  // Using the hardcoded password
    database: 'testapp'
});

// API endpoint using hardcoded API key
app.get('/api/data', (req, res) => {
    const headers = {
        'Authorization': `Bearer ${API_KEY}`,  // Using hardcoded API key
        'Content-Type': 'application/json'
    };
    
    // Some API logic here
    res.json({ message: 'Data retrieved' });
});

// JWT signing with hardcoded secret
const jwt = require('jsonwebtoken');
function createToken(payload) {
    return jwt.sign(payload, JWT_SECRET);  // Using hardcoded JWT secret
}

console.log('Server starting with hardcoded credentials...');