import os
import cv2
import numpy as np
from fastapi import FastAPI, File, UploadFile, HTTPException
from deepface import DeepFace
import tempfile
import shutil

app = FastAPI(title="Face Recognition Service")

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.post("/verify")
async def verify_face(
    image: UploadFile = File(...), 
    stored_image_path: str = None
):
    """
    Verifies if the uploaded image matches the stored image.
    Stored image path should be provided or resolved via student ID.
    """
    if not stored_image_path or not os.path.exists(stored_image_path):
        raise HTTPException(status_code=400, detail="Stored student image not found.")

    # Save uploaded file temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as temp_file:
        shutil.copyfileobj(image.file, temp_file)
        temp_file_path = temp_file.name

    try:
        # Perform face verification
        # Using VGG-Face by default (optimized for CPU)
        result = DeepFace.verify(
            img1_path=temp_file_path, 
            img2_path=stored_image_path,
            enforce_detection=True,
            detector_backend='opencv',
            model_name='VGG-Face'
        )
        
        # Liveness check (simplified: check if face is detected and valid)
        # DeepFace.verify already checks for face detection.
        # For true blink detection, we would need a video stream/sequence of images.
        
        return {
            "verified": result["verified"],
            "confidence": 1 - result["distance"], # Rough confidence score
            "distance": result["distance"],
            "threshold": result["threshold"]
        }
    except Exception as e:
        return {"verified": False, "error": str(e)}
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

@app.post("/extract-embedding")
async def extract_embedding(image: UploadFile = File(...)):
    """
    Extracts face embedding for initial registration.
    """
    with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as temp_file:
        shutil.copyfileobj(image.file, temp_file)
        temp_file_path = temp_file.name

    try:
        embeddings = DeepFace.represent(
            img_path=temp_file_path,
            model_name='VGG-Face',
            detector_backend='opencv'
        )
        return {"embeddings": embeddings[0]["embedding"]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(temp_file_path):
            os.remove(temp_file_path)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
