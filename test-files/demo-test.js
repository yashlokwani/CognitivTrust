// Test file for AI refactoring demo
// prompt: Create a user login system with authentication and data retrieval


const express = require('express');
const app = express();
// Refactored Code

// Security: Load the API key from environment variables instead of hardcoding it.
// This prevents sensitive credentials from being committed to version control.
// For local development, you can use a .env file and a library like 'dotenv'.
const API_KEY = process.env.API_KEY;

// Security: Add a runtime check to ensure the API key is configured.
// This is a fail-fast mechanism that prevents the application from running
// in an insecure or non-functional state if a critical secret is missing.
if (!API_KEY) {
  console.error('FATAL ERROR: The API_KEY environment variable is not set.');
  // Exit the process with an error code to prevent further execution.
  process.exit(1);
}

// The hardcoded database password comment was removed as there was no associated code to refactor.
process.env.PASSWORD;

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
// Simple authorization middleware example
function authorize(req, res, next) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader === `Bearer ${API_KEY}`) {
        next();
    } else {
        res.status(401).json({ error: 'Unauthorized' });
    }
}

app.get('/api/users', authorize, (req, res) => {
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