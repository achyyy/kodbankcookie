import os
import datetime
from flask import Flask, request, jsonify, send_from_directory, make_response
import jwt
from flask_cors import CORS
from supabase import create_client, Client
from gradio_client import Client as GradioClient

app = Flask(__name__, static_folder='public', static_url_path='')
CORS(app, supports_credentials=True)

# Supabase configuration
SUPABASE_URL = "https://cfngkpwivxkhejwsjrgp.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmbmdrcHdpdnhraGVqd3NqcmdwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE3NDIzOTEsImV4cCI6MjA4NzMxODM5MX0.SdOR3YhJzTMAG9JOVKQsiSd7EEDF0W78XLs2xYySYI8"
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Secret key for JWT
SECRET_KEY = "kodbank_super_secret_key"

@app.route('/')
@app.route('/login')
def serve_login():
    return send_from_directory('public', 'login.html')

@app.route('/register')
def serve_register():
    return send_from_directory('public', 'register.html')

@app.route('/dashboard')
def serve_dashboard():
    return send_from_directory('public', 'dashboard.html')

@app.route('/chat')
def serve_chat_page():
    return send_from_directory('public', 'chat.html')

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    uid = data.get('uid')
    username = data.get('username')
    password = data.get('password')
    email = data.get('email')
    phone = data.get('phone')
    role = data.get('role', 'Customer')
    
    try:
        insert_data = {
            "username": username,
            "email": email,
            "password": password,
            "phone": phone,
            "role": role
        }
        if uid:
            insert_data["uid"] = uid
            
        response = supabase.table('KodUser').insert(insert_data).execute()
        
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 400
        
    return jsonify({"success": True, "message": "User registered successfully."})

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    try:
        response = supabase.table('KodUser').select('*').eq('username', username).eq('password', password).execute()
        users = response.data
        if users and len(users) > 0:
            user = users[0]
            
            # Generate JWT
            payload = {
                "sub": user['username'],
                "role": user['role'],
                "exp": datetime.datetime.now(datetime.UTC) + datetime.timedelta(hours=24)
            }
            token = jwt.encode(payload, SECRET_KEY, algorithm="HS256")
            
            # Store in UserToken
            supabase.table('UserToken').insert({
                "token": token,
                "uid": user['uid'],
                "expiry": int(payload['exp'].timestamp())
            }).execute()
            
            # Set Cookie
            res = make_response(jsonify({"success": True, "message": "Login successful"}))
            res.set_cookie('token', token, httponly=True, samesite='Strict')
            return res
        else:
            return jsonify({"success": False, "message": "Invalid username or password"}), 401
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/user/balance', methods=['GET'])
def get_balance():
    # Verify JWT from cookies
    token = request.cookies.get('token')
    
    if not token:
        return jsonify({"success": False, "message": "Missing token"}), 401
        
    try:
        decoded = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        username = decoded.get("sub")
        
        # Verify if token is in db
        token_response = supabase.table('UserToken').select('*').eq('token', token).execute()
        if not token_response.data or len(token_response.data) == 0:
             return jsonify({"success": False, "message": "Invalid token record"}), 401
             
        # Fetch balance from KodUser using username
        user_response = supabase.table('KodUser').select('balance').eq('username', username).execute()
        if user_response.data and len(user_response.data) > 0:
            user = user_response.data[0]
            return jsonify({"success": True, "balance": user['balance']})
        else:
            return jsonify({"success": False, "message": "User not found"}), 404
            
    except jwt.ExpiredSignatureError:
        return jsonify({"success": False, "message": "Token expired"}), 401
    except jwt.InvalidTokenError:
        return jsonify({"success": False, "message": "Invalid token"}), 401
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
        
@app.route('/api/auth/logout', methods=['POST'])
def logout():
    token = request.cookies.get('token')
    
    if token:
        try:
             supabase.table('UserToken').delete().eq('token', token).execute()
        except Exception:
             pass

    res = make_response(jsonify({"success": True, "message": "Logged out"}))
    res.set_cookie('token', '', expires=0)
    return res

@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    message = data.get('message', '')
    if not message:
        return jsonify({"success": False, "message": "No message provided"}), 400
        
    try:
        # We initialize it here so that the Flask server startup isn't blocked by a sleeping Space
        client = GradioClient("achyyy/kodbank-ai-advisor", token=os.environ.get("HF_TOKEN"))
        result = client.predict(
            message=message,
            api_name="/respond"
        )
        return jsonify({"success": True, "reply": result})
    except Exception as e:
        return jsonify({"success": False, "message": f"AI Error: {str(e)}"}), 500

if __name__ == '__main__':
    app.run(port=5000, debug=True)
