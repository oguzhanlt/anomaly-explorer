from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.logic import analyze_csv, load_csv_from_text
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],      
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
from fastapi import UploadFile, File
import json


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    raw_bytes = file.file.read()
    text = raw_bytes.decode("utf-8")
    df = load_csv_from_text(text)
    result = analyze_csv(df)
    print("Analysis result: ", result)
    return result

            