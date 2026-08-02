# DocMind AI

DocMind AI is an AI-powered document intelligence platform that enables users to manage, analyze, and interact with their documents.

## Features

* Personal document workspace
* RAG-based document question answering
* AI-generated summaries
* Flashcard generation
* Document comparison and contextual insights

## Tech Stack

* **Frontend:** React.js
* **Backend:** FastAPI, Python
* **AI:** RAG, Embeddings, LLMs
* **Database:** PostgreSQL, Vector Database
* **Tools:** Docker

## Running the Project

### Backend

Create and activate virtual environment:

```bash
python -m venv .venv
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r backend/requirements.txt
```

Run backend:

```bash
cd backend
uvicorn app.main:app --reload
```

### Frontend

Install dependencies:

```bash
cd frontend
npm install
```

Run frontend:

```bash
npm run dev
```

### Docker

Run services using Docker Compose:

```bash
docker-compose up --build
```

Stop services:

```bash
docker-compose down
```

## Author

Prakruti Tank
