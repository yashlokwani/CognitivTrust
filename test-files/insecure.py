# Test file with security issues for Python
# prompt: Create a web application with user authentication and database access

import os
import sqlite3
import subprocess
from flask import Flask, request, jsonify, render_template_string

app = Flask(__name__)

# ⚠️ SECURITY ISSUE: Hardcoded secrets
API_KEY = "sk-abcdef1234567890abcdef1234567890"
SECRET_KEY = "super-secret-flask-key-123"
DATABASE_PASSWORD = "hardcoded_db_password"

app.secret_key = SECRET_KEY

# ⚠️ SECURITY ISSUE: Missing authorization
@app.route('/api/users')
def get_users():
    conn = sqlite3.connect('users.db')
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users")
    users = cursor.fetchall()
    conn.close()
    return jsonify(users)

# ⚠️ SECURITY ISSUE: SQL Injection
@app.route('/api/user/<user_id>')
def get_user(user_id):
    conn = sqlite3.connect('users.db')
    cursor = conn.cursor()
    query = f"SELECT * FROM users WHERE id = {user_id}"
    cursor.execute(query)
    user = cursor.fetchone()
    conn.close()
    return jsonify(user)

# ⚠️ SECURITY ISSUE: Admin route without auth
@app.route('/admin/delete/<user_id>', methods=['DELETE'])
def delete_user(user_id):
    conn = sqlite3.connect('users.db')
    cursor = conn.cursor()
    cursor.execute(f"DELETE FROM users WHERE id = {user_id}")
    conn.commit()
    conn.close()
    return jsonify({"message": "User deleted"})

# ⚠️ SECURITY ISSUE: Command injection
@app.route('/api/ping', methods=['POST'])
def ping_host():
    host = request.json.get('host')
    command = f"ping -c 4 {host}"
    result = subprocess.run(command, shell=True, capture_output=True, text=True)
    return jsonify({"output": result.stdout})

# ⚠️ SECURITY ISSUE: Path traversal
@app.route('/api/read-file', methods=['POST'])
def read_file():
    filename = request.json.get('filename')
    try:
        with open(f"./files/{filename}", 'r') as f:
            content = f.read()
        return jsonify({"content": content})
    except Exception as e:
        return jsonify({"error": str(e)})

# ⚠️ SECURITY ISSUE: Template injection
@app.route('/welcome/<name>')
def welcome(name):
    template = f"<h1>Welcome {name}!</h1>"
    return render_template_string(template)

# Function with hardcoded credentials
def connect_to_external_service():
    import requests
    
    headers = {
        'Authorization': f'Bearer {API_KEY}',
        'X-API-Key': 'another-hardcoded-key-xyz789'
    }
    
    response = requests.get('https://api.external.com/data', headers=headers)
    return response.json()

if __name__ == '__main__':
    # ⚠️ SECURITY ISSUE: Debug mode in production
    app.run(debug=True, host='0.0.0.0', port=5000)