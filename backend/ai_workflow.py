
from typing import TypedDict, Any

import pandas as pd


from langgraph.graph import StateGraph, START, END


# 1. Define the shared state between agents
class DataPilotState(TypedDict):
    df: Any
    data_analysis: dict
    business_insights: list
    recommendations: list
    final_report: dict

# 2. Data Analyst Agent
def data_analyst_agent(state: DataPilotState):

    df = state["df"]

    analysis = {
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "column_names": df.columns.tolist(),
        "missing_values": {
            str(column): int(value)
            for column, value in df.isnull().sum().items()
        },
        "duplicate_rows": int(df.duplicated().sum()),
    }

    # Calculate numerical statistics
    numeric_columns = df.select_dtypes(include="number").columns

    analysis["numeric_summary"] = {}

    for column in numeric_columns:
        analysis["numeric_summary"][str(column)] = {
            "total": round(float(df[column].sum()), 2),
            "average": round(float(df[column].mean()), 2),
            "minimum": round(float(df[column].min()), 2),
            "maximum": round(float(df[column].max()), 2),
        }

    # Product-wise revenue
    if "Product" in df.columns and "Revenue" in df.columns:
        product_revenue = (
            df.groupby("Product")["Revenue"]
            .sum()
            .sort_values(ascending=False)
        )

        analysis["product_wise_revenue"] = {
            str(key): round(float(value), 2)
            for key, value in product_revenue.items()
        }

    # Region-wise revenue
    if "Region" in df.columns and "Revenue" in df.columns:
        region_revenue = (
            df.groupby("Region")["Revenue"]
            .sum()
            .sort_values(ascending=False)
        )

        analysis["region_wise_revenue"] = {
            str(key): round(float(value), 2)
            for key, value in region_revenue.items()
        }

    print("Data Analyst Agent completed analysis.")

    return {"data_analysis": analysis}


# 3. Business Analyst Agent
def business_analyst_agent(state: DataPilotState):

    analysis = state["data_analysis"]

    insights = []

    # Identify top-performing product
    product_data = analysis.get("product_wise_revenue", {})

    if product_data:
        top_product = max(product_data, key=product_data.get)

        insights.append(
            f"{top_product} is the highest revenue-generating product "
            f"with revenue of {product_data[top_product]}."
        )

        lowest_product = min(product_data, key=product_data.get)

        insights.append(
            f"{lowest_product} generates the lowest revenue "
            f"with {product_data[lowest_product]}."
        )

    # Identify top-performing region
    region_data = analysis.get("region_wise_revenue", {})

    if region_data:
        top_region = max(region_data, key=region_data.get)

        insights.append(
            f"{top_region} is the highest revenue-generating region "
            f"with revenue of {region_data[top_region]}."
        )

    # Check data quality
    missing_values = analysis.get("missing_values", {})

    total_missing = sum(missing_values.values())

    if total_missing == 0:
        insights.append("The dataset contains no missing values.")

    if analysis.get("duplicate_rows", 0) == 0:
        insights.append("The dataset contains no duplicate rows.")

    print("Business Analyst Agent completed interpretation.")

    return {"business_insights": insights}

# 4. Recommendation Agent
def recommendation_agent(state: DataPilotState):

    insights = state["business_insights"]
    recommendations = []

    for insight in insights:

        if "highest revenue-generating product" in insight:

            product = insight.split(" is ")[0]

            recommendations.append(
                f"Maintain sufficient inventory of {product} "
                "because it is the strongest revenue contributor."
            )

        elif "lowest revenue" in insight:

            product = insight.split(" generates")[0]

            recommendations.append(
                f"Study customer demand for {product} and consider "
                "targeted promotions to improve its sales."
            )

        elif "highest revenue-generating region" in insight:

            region = insight.split(" is ")[0]

            recommendations.append(
                f"Analyze the successful sales strategies in {region} "
                "and explore opportunities to apply them in other regions."
            )

    if not recommendations:
        recommendations.append(
            "Collect more business data to identify opportunities "
            "for improving performance."
        )

    print("Recommendation Agent completed.")

    return {"recommendations": recommendations}


# 5. Report Generator Agent
def report_generator_agent(state: DataPilotState):

    analysis = state["data_analysis"]
    insights = state["business_insights"]
    recommendations = state["recommendations"]

    report = {
        "title": "AI Business Intelligence Report",

        "dataset_overview": {
            "total_rows": analysis["total_rows"],
            "total_columns": analysis["total_columns"],
            "column_names": analysis["column_names"],
            "missing_values": analysis["missing_values"],
            "duplicate_rows": analysis["duplicate_rows"]
        },

        "data_analysis": analysis,

        "business_insights": insights,

        "recommendations": recommendations
    }

    print("Report Generator Agent completed.")

    return {"final_report": report}

# 3. Build LangGraph workflow
def create_datapilot_workflow():

    workflow = StateGraph(DataPilotState)

    workflow.add_node("data_analyst", data_analyst_agent)

    workflow.add_edge(START, "data_analyst")
    workflow.add_edge("data_analyst", END)

    return workflow.compile()


# 4. Create the workflow



def create_datapilot_workflow():

    workflow = StateGraph(DataPilotState)

    workflow.add_node("data_analyst", data_analyst_agent)
    workflow.add_node("business_analyst", business_analyst_agent)
    workflow.add_node("recommendation", recommendation_agent)
    workflow.add_node("report_generator", report_generator_agent)

    workflow.add_edge(START, "data_analyst")
    workflow.add_edge("data_analyst", "business_analyst")
    workflow.add_edge("business_analyst", "recommendation")
    workflow.add_edge("recommendation", "report_generator")
    workflow.add_edge("report_generator", END)

    return workflow.compile()

datapilot_workflow = create_datapilot_workflow()