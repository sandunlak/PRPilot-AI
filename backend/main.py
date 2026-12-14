
from fastapi import FastAPI

# Create the FastAPI application
app = FastAPI(
    title="PRPilot AI API",
    description="AI-powered Pull Request Analysis Platform",
    version="1.0.0"
)


# Root endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to PRPilot AI",
        "status": "running"
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "PRPilot Backend"
    }


# Dashboard endpoint
@app.get("/api/v1/dashboard")
def dashboard():
    return {
        "total_pull_requests": 0,
        "analyzed_pull_requests": 0,
        "failed_builds": 0,
        "status": "operational"
    }
