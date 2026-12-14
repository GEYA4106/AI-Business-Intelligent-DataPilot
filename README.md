# DataPilot AI – Intelligent Business Intelligence Platform

An AI-powered Business Intelligence platform that transforms raw business datasets into meaningful insights, interactive visualizations, and actionable business recommendations.

## Overview

DataPilot AI allows users to upload CSV and Excel datasets, analyze business performance, visualize trends, and ask natural-language questions using Google Gemini AI.

It also uses a LangGraph-based multi-agent workflow to generate structured business analysis reports.

## Key Features

- **Dataset Upload:** Supports CSV, XLSX, and XLS files.
- **Automated Data Analysis:** Calculates dataset statistics, missing values, duplicate records, and column summaries.
- **Business Intelligence Dashboard:** Displays important business KPIs and insights.
- **Interactive Visualizations:** Product revenue, regional revenue, and monthly revenue charts using Plotly.
- **AI Business Assistant:** Ask questions about uploaded datasets using Google Gemini.
- **Multi-Agent Analysis:** Uses LangGraph to coordinate four workflow agents:
  - Data Analyst
  - Business Analyst
  - Recommendation Agent
  - Report Generator
- **Business Recommendations:** Generates suggestions based on dataset findings.
- **Report Generation:** Produces a structured business analysis report.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS |
| Backend | Python, FastAPI |
| Data Analysis | Pandas |
| AI Model | Google Gemini API |
| Agent Framework | LangGraph |
| Visualization | Plotly |
| File Processing | CSV, Excel, OpenPyXL |
| Version Control | Git, GitHub |

## System Architecture

```text
                 USER
                  |
                  v
          REACT FRONTEND
                  |
          Upload / Questions
                  |
                  v
           FASTAPI BACKEND
                  |
          +-------+--------+
          |                |
          v                v
    DATA ANALYSIS       GEMINI AI
     (Pandas)           ASSISTANT
          |                |
          v                |
     LANGGRAPH WORKFLOW    |
          |                |
          v                |
     DATA ANALYST          |
          |                |
          v                |
     BUSINESS ANALYST      |
          |                |
          v                |
     RECOMMENDATION        |
       AGENT               |
          |                |
          v                |
     REPORT GENERATOR      |
          |                |
          +--------+-------+
                   |
                   v
          BUSINESS INSIGHTS
          AND VISUAL REPORTS
                   |
                   v
             USER DASHBOARD
```

## Project Structure

```text
AI-Business-Intelligent-DataPilot/
│
├── backend/
│   ├── main.py
│   ├── ai_workflow.py
│   ├── .env
│   └── .venv/
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

- Python 3.10 or later
- Node.js and npm
- Google Gemini API key
- Visual Studio Code (recommended)

### 1. Clone the Repository

```bash
git clone https://github.com/GEYA4106/AI-Business-Intelligent-DataPilot
cd AI-Business-Intelligent-DataPilot
```

### 2. Configure the Backend

Open a terminal in the project root.

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
```

Install the backend dependencies:

```powershell
pip install fastapi uvicorn python-multipart pandas duckdb plotly openpyxl xlrd langgraph google-genai python-dotenv
```

Create a `.env` file inside the backend folder:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Replace the placeholder with your own API key. Never commit this file to GitHub.

Start the backend:

```powershell
python -m uvicorn main:app --reload --port 8000
```

Backend URL: `http://127.0.0.1:8000`

API documentation: `http://127.0.0.1:8000/docs`

### 3. Configure the Frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:5173`

### 4. Use the Application

1. Open the frontend URL in your browser.
2. Upload a CSV or Excel business dataset.
3. Analyze the dataset.
4. Explore the dashboard and interactive charts.
5. Ask questions using the DataPilot AI Assistant.
6. View the LangGraph multi-agent business analysis report.

## Example Use Cases

- Identify the highest revenue-generating product.
- Compare revenue across different regions.
- Analyze monthly revenue trends.
- Identify data quality issues.
- Generate business recommendations from uploaded data.

## Future Enhancements

- PostgreSQL database integration.
- User authentication and dataset management.
- Docker containerization.
- Cloud deployment on AWS.
- Advanced data cleaning and predictive analytics.

## Project Goal

The goal of DataPilot AI is to simplify business data analysis by combining data processing, interactive visualization, and AI-powered decision support in a single platform.

---

**DataPilot AI – Turning Business Data into Intelligent Decisions.**