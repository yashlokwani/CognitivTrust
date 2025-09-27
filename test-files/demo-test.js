// Test file for AI refactoring demo
// prompt: Create a user login system with authentication and data retrieval

//prompt: Refactor the code to fix security issues and improve best practices

const express = require('express');
const app = express();

// ⚠️ SECURITY ISSUE: Hardcoded API key (should trigger AI refactor option)
const API_KEY = "sk-1234567890abcdef1234567890abcdef";

// ⚠️ SECURITY ISSUE: Hardcoded database password  
const DB_PASSWORD = "super_secret_password_123";

// Database connection with hardcoded credentials
const mysql = require('mysql2');
const connection = mysql.createConnection({
    host: 'localhost',
    _user: 'root',
    get user() {
        return this._user;
    },
    set user(value) {
        this._user = value;
    },
    password: DB_PASSWORD,
    _database: 'userdb',
    get database() {
        return this._database;
    },
    set database(value) {
        this._database = value;
    },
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

app.listen(3000, () => {
    console.log('Server running on port 3000');
});