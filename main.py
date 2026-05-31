import firebase_admin
from firebase_admin import credentials, firestore

cred = credentials.Certificate("my_key.json")
firebase_admin.initialize_app(cred)

db = firestore.client()

data = {
    "temperature": 25,
    "humidity": 60
}

db.collection("sensor_data").add(data)

print("Data sent to Firebase")

