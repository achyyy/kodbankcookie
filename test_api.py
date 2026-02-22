import requests

BASE_URL = "http://localhost:5000/api"

print("1. Registering user...")
res = requests.post(f"{BASE_URL}/auth/register", json={
    "username": "testuser",
    "password": "testpassword",
    "email": "test@test.com",
    "phone": "1234567890"
})
print(res.json())

print("2. Logging in...")
session = requests.Session()
res = session.post(f"{BASE_URL}/auth/login", json={
    "username": "testuser",
    "password": "testpassword"
})
print(res.json())

print("3. Checking Balance...")
res = session.get(f"{BASE_URL}/user/balance")
print(res.json())

print("4. Logging out...")
res = session.post(f"{BASE_URL}/auth/logout")
print(res.json())

print("5. Checking Balance after logout...")
res = session.get(f"{BASE_URL}/user/balance")
print(res.json())
