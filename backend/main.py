
import os
import uuid
import json

import pandas as pd

from dotenv import load_dotenv
from google import genai

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from ai_workflow import datapilot_workflow


# ==================================================
# 1. CONFIGURATION
# ==================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")

os.makedirs(UPLOAD_DIR, exist_ok=True)

# Load environment variables from backend/.env
load_dotenv(os.path.join(BASE_DIR, ".env"))

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

gemini_client = None

if GEMINI_API_KEY:
    gemini_client = genai.Client(api_key=GEMINI_API_KEY)


# ==================================================
# 2. CREATE FASTAPI APPLICATION
# ==================================================

app = FastAPI(
    title="AI Business Intelligence DataPilot",
    description="An AI-powered Business Intelligence Platform",
    version="1.0.0"
)


# ==================================================
# 3. CONNECT FRONTEND WITH BACKEND
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://ai-business-intelligent-data-pilot.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==================================================
# 4. REQUEST MODEL FOR GEMINI
# ==================================================

class QuestionRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


# ==================================================
# 5. HELPER FUNCTION TO READ DATASETS
# ==================================================

def read_dataset(file_path):

    extension = os.path.splitext(file_path)[1].lower()

    if extension == ".csv":
        return pd.read_csv(file_path)

    elif extension in [".xlsx", ".xls"]:
        return pd.read_excel(file_path)

    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format"
        )


def get_dataset_path(dataset_id):

    safe_filename = os.path.basename(dataset_id)

    if safe_filename != dataset_id:
        raise HTTPException(
            status_code=400,
            detail="Invalid dataset ID"
        )

    file_path = os.path.join(UPLOAD_DIR, safe_filename)

    if not os.path.isfile(file_path):
        raise HTTPException(
            status_code=404,
            detail="Dataset not found. Please upload the dataset again."
        )

    return file_path


# ==================================================
# 6. HOME API
# ==================================================

@app.get("/")
def home():

    return {
        "message": "Welcome to DataPilot AI!"
    }


# ==================================================
# 7. HEALTH CHECK API
# ==================================================

@app.get("/health")
def health():

    return {
        "status": "Backend is running successfully"
    }


# ==================================================
# 8. DATASET UPLOAD API
# ==================================================

@app.post("/upload")
async def upload_dataset(file: UploadFile = File(...)):

    allowed_extensions = [".csv", ".xlsx", ".xls"]

    filename = file.filename or ""

    extension = os.path.splitext(filename)[1].lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Only CSV and Excel files are allowed"
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="File size must be below 10 MB"
        )

    saved_filename = f"{uuid.uuid4()}{extension}"

    file_path = os.path.join(UPLOAD_DIR, saved_filename)

    try:

        # Save uploaded dataset
        with open(file_path, "wb") as f:
            f.write(content)

        # Read dataset
        df = read_dataset(file_path)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="The uploaded dataset has no rows"
            )

        # Generate dataset preview
        preview = json.loads(
            df.head(10).to_json(
                orient="records",
                date_format="iso"
            )
        )

        return {
            "message": "Dataset uploaded successfully",
            "filename": filename,
            "dataset_id": saved_filename,
            "rows": len(df),
            "columns": len(df.columns),
            "column_names": df.columns.tolist(),
            "missing_values": {
                str(k): int(v)
                for k, v in df.isnull().sum().items()
            },
            "preview": preview
        }

    except HTTPException:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise

    except Exception as e:
        if os.path.exists(file_path):
            os.remove(file_path)

        raise HTTPException(
            status_code=400,
            detail=f"Could not read the uploaded file: {str(e)}"
        )


# ==================================================
# 9. DATASET ANALYSIS API
# ==================================================

@app.get("/analyze/{dataset_id}")
def analyze_dataset(dataset_id: str):

    file_path = get_dataset_path(dataset_id)

    try:

        df = read_dataset(file_path)

        # A. Basic information
        total_rows = len(df)

        total_columns = len(df.columns)

        numeric_columns = df.select_dtypes(
            include="number"
        ).columns.tolist()

        categorical_columns = df.select_dtypes(
            include=["object", "category", "bool"]
        ).columns.tolist()

        missing_cells = int(
            df.isnull().sum().sum()
        )

        duplicate_rows = int(
            df.duplicated().sum()
        )

        # B. Numeric analysis
        numeric_summary = {}

        if numeric_columns:

            numeric_summary = json.loads(
                df[numeric_columns]
                .describe()
                .round(2)
                .to_json()
            )

        # C. Categorical analysis
        categorical_summary = {}

        for column in categorical_columns:

            categorical_summary[column] = json.loads(
                df[column]
                .value_counts()
                .head(5)
                .to_json()
            )

        # D. Business analysis
        business_insights = []

        column_lookup = {
            str(column).strip().lower(): column
            for column in df.columns
        }

        revenue_column = column_lookup.get("revenue")
        sales_column = column_lookup.get("sales")
        product_column = column_lookup.get("product")
        region_column = column_lookup.get("region")
        month_column = column_lookup.get("month")

        # Revenue analysis
        if (
            revenue_column is not None
            and pd.api.types.is_numeric_dtype(df[revenue_column])
        ):

            total_revenue = float(
                df[revenue_column].sum()
            )

            business_insights.append({
                "title": "Total Revenue",
                "value": round(total_revenue, 2)
            })

            # Top product
            if product_column is not None:

                product_revenue = (
                    df.dropna(subset=[product_column])
                    .groupby(product_column)[revenue_column]
                    .sum()
                    .sort_values(ascending=False)
                )

                if not product_revenue.empty:

                    business_insights.append({
                        "title": "Top Revenue-Generating Product",
                        "value": str(product_revenue.index[0]),
                        "revenue": round(
                            float(product_revenue.iloc[0]), 2
                        )
                    })

            # Top region
            if region_column is not None:

                region_revenue = (
                    df.dropna(subset=[region_column])
                    .groupby(region_column)[revenue_column]
                    .sum()
                    .sort_values(ascending=False)
                )

                if not region_revenue.empty:

                    business_insights.append({
                        "title": "Top Revenue-Generating Region",
                        "value": str(region_revenue.index[0]),
                        "revenue": round(
                            float(region_revenue.iloc[0]), 2
                        )
                    })

        # Sales analysis
        if (
            sales_column is not None
            and pd.api.types.is_numeric_dtype(df[sales_column])
        ):

            business_insights.append({
                "title": "Total Sales",
                "value": round(float(df[sales_column].sum()), 2)
            })

            business_insights.append({
                "title": "Average Sales",
                "value": round(float(df[sales_column].mean()), 2)
            })
                        # Prepare data for interactive charts
        chart_data = {}

        if revenue_column is not None and pd.api.types.is_numeric_dtype(df[revenue_column]):

            if product_column is not None:
                product_chart = (
                    df.dropna(subset=[product_column])
                    .groupby(product_column)[revenue_column]
                    .sum()
                    .sort_values(ascending=False)
                )

                chart_data["product_revenue"] = {
                    "labels": [str(x) for x in product_chart.index],
                    "values": [float(x) for x in product_chart.values]
                }

            if region_column is not None:
                region_chart = (
                    df.dropna(subset=[region_column])
                    .groupby(region_column)[revenue_column]
                    .sum()
                    .sort_values(ascending=False)
                )

                chart_data["region_revenue"] = {
                    "labels": [str(x) for x in region_chart.index],
                    "values": [float(x) for x in region_chart.values]
                }

            if month_column is not None:
                month_chart = (
                    df.dropna(subset=[month_column])
                    .groupby(month_column, sort=False)[revenue_column]
                    .sum()
                )

                chart_data["monthly_revenue"] = {
                    "labels": [str(x) for x in month_chart.index],
                    "values": [float(x) for x in month_chart.values]
                }
                
        return {
            "message": "Dataset analyzed successfully",
            "chart_data": chart_data,
            "dataset_overview": {
                "total_rows": total_rows,
                "total_columns": total_columns,
                "numeric_columns": numeric_columns,
                "categorical_columns": categorical_columns,
                "missing_cells": missing_cells,
                "duplicate_rows": duplicate_rows
            },

            "numeric_summary": numeric_summary,

            "categorical_summary": categorical_summary,

            "business_insights": business_insights
        }

    except HTTPException:
        raise

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================================================
# 10. GEMINI AI BUSINESS QUESTION API
# ==================================================


@app.post("/ask/{dataset_id}")
def ask_gemini(dataset_id: str, request: QuestionRequest):

    if not gemini_client:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured."
        )

    file_path = get_dataset_path(dataset_id)

    try:
        # Step 1: Read the uploaded dataset
        df = read_dataset(file_path)

        # Step 2: Execute LangGraph multi-agent workflow
        workflow_result = datapilot_workflow.invoke({
            "df": df,
            "data_analysis": {},
            "business_insights": [],
            "recommendations": [],
            "final_report": {}
        })

        # Step 3: Extract the final report
        final_report = workflow_result["final_report"]

        # Step 4: Prepare dataset information for Gemini
        dataset_context = {
            "analysis": final_report["data_analysis"],
            "business_insights": final_report["business_insights"],
            "recommendations": final_report["recommendations"]
        }

        # Step 5: Create Gemini prompt
        prompt = f"""
You are an expert Business Intelligence analyst.

The following dataset has already been analyzed
by a multi-agent AI workflow.

DATA ANALYSIS:
{json.dumps(dataset_context, indent=2, default=str)}

USER QUESTION:
{request.question}

INSTRUCTIONS:
1. Answer using the actual calculated dataset values.
2. Use the business insights and recommendations provided.
3. Never invent numbers or statistics.
4. Give practical business recommendations.
5. Format your answer using clear headings and bullet points.
6. If information is unavailable, explain that clearly.
7. Never assume a currency symbol.
   If the dataset does not specify a currency, display
   numerical values without a currency symbol.

Provide a detailed and useful business analysis.
"""

        # Step 6: Ask Gemini
        response = gemini_client.interactions.create(
            model="gemini-3.5-flash-lite",
            input=prompt
        )

        answer = response.output_text

        if not answer:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        # Step 7: Return both results
        return {
            "question": request.question,
            "answer": answer,
            "multi_agent_report": final_report,
            "agents_completed": [
                "Data Analyst Agent",
                "Business Analyst Agent",
                "Recommendation Agent",
                "Report Generator Agent"
            ]
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {str(e)}"
        )
