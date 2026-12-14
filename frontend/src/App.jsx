import Plot from "react-plotly.js";
import ReactMarkdown from "react-markdown";
import { useState, useRef } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function App() {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [analysis, setAnalysis] = useState(null);

  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  // Gemini AI Chat
  const [chatQuestion, setChatQuestion] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  // LangGraph Multi-Agent Report
  const [multiAgentReport, setMultiAgentReport] = useState(null);
  // ----------------------------------
  // 1. UPLOAD DATASET
  // ----------------------------------

  async function uploadFile() {
    const file = fileInputRef.current?.files?.[0];

    if (!file) {
      setError("Please select a CSV or Excel file first.");
      return;
    }

    setLoading("upload");
    setError("");
    setDataset(null);
    setAnalysis(null);
    setChatMessages([]);
    setChatError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(
  "https://ai-business-intelligent-datapilot.onrender.com/upload",
  {
    method: "POST",
    body: formData,
  }
);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Upload failed");
      }

      setDataset(data);

    } catch (err) {
      console.error("Upload error:", err);
      setError(err.message);
    } finally {
      setLoading("");
    }
  }

  // ----------------------------------
  // 2. ANALYZE DATASET
  // ----------------------------------

  async function analyzeDataset() {
    if (!dataset?.dataset_id) {
      setError("Please upload a dataset first.");
      return;
    }

    setLoading("analyze");
    setError("");
    setAnalysis(null);

    try {
      const response = await fetch(
  `https://ai-business-intelligent-datapilot.onrender.com/analyze/${encodeURIComponent(
    dataset.dataset_id
  )}`
);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed");
      }

      setAnalysis(data);

    } catch (err) {
      console.error("Analysis error:", err);
      setError(err.message);
    } finally {
      setLoading("");
    }
  }

  // ----------------------------------
// 3. ASK GEMINI AI
// ----------------------------------

async function askGemini(question = chatQuestion) {
  const userQuestion = question.trim();

  if (!dataset?.dataset_id) {
    setChatError("Please upload a dataset first.");
    return;
  }

  if (!userQuestion) {
    setChatError("Please enter a question.");
    return;
  }

  if (chatLoading) return;

  setChatError("");
  setChatQuestion("");

  setChatMessages((previous) => [
    ...previous,
    {
      role: "user",
      content: userQuestion,
    },
  ]);

  setChatLoading(true);

  try {
    const response = await fetch(
      `https://ai-business-intelligent-datapilot.onrender.com/ask/${encodeURIComponent(
        dataset.dataset_id
      )}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: userQuestion,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Gemini request failed.");
    }

    // Display Gemini's answer
    setChatMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: data.answer,
      },
    ]);

    // Store LangGraph report
    setMultiAgentReport(data.multi_agent_report || null);

  } catch (err) {
    console.error("Gemini error:", err);
    setChatError(err.message || "Unable to connect to Gemini.");
  } finally {
    setChatLoading(false);
  }
}


  // ----------------------------------
  // 3. FORMAT NUMBERS
  // ----------------------------------

  function formatNumber(value) {
    return Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });
  }
  // ----------------------------------
// 5. DOWNLOAD PDF REPORT
// ----------------------------------

function downloadPDFReport() {
  if (!dataset || !analysis) {
    setError("Please upload and analyze a dataset first.");
    return;
  }

  const doc = new jsPDF();

  let y = 20;

  // Helper: add section heading
  function addHeading(title) {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(37, 99, 235);
    doc.text(title, 14, y);

    y += 10;
  }

  // Helper: add normal text
  function addText(text) {
    const lines = doc.splitTextToSize(String(text), 180);

    if (y + lines.length * 6 > 275) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(50, 50, 50);
    doc.text(lines, 14, y);

    y += lines.length * 6 + 3;
  }

  // Helper: add table
  function addTable(headers, rows) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }

    autoTable(doc, {
      startY: y,
      head: [headers],
      body: rows,
      theme: "grid",
      styles: {
        fontSize: 9,
        cellPadding: 3,
      },
      headStyles: {
        fillColor: [37, 99, 235],
      },
      margin: { left: 14, right: 14 },
    });

    y = doc.lastAutoTable.finalY + 12;
  }

  // REPORT TITLE
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(37, 99, 235);
  doc.text("DataPilot AI", 14, y);

  y += 10;

  doc.setFontSize(13);
  doc.setTextColor(50, 50, 50);
  doc.text("Business Intelligence Analysis Report", 14, y);

  y += 8;

  doc.setFontSize(10);
  doc.text(`Dataset: ${dataset.filename}`, 14, y);

  y += 7;
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, y);

  y += 12;

  // DATASET OVERVIEW
  addHeading("1. Dataset Overview");

  addTable(
    ["Metric", "Value"],
    [
      ["Total Rows", analysis.dataset_overview.total_rows],
      ["Total Columns", analysis.dataset_overview.total_columns],
      ["Missing Cells", analysis.dataset_overview.missing_cells],
      ["Duplicate Rows", analysis.dataset_overview.duplicate_rows],
      [
        "Numeric Columns",
        analysis.dataset_overview.numeric_columns.join(", "),
      ],
      [
        "Categorical Columns",
        analysis.dataset_overview.categorical_columns.join(", "),
      ],
    ]
  );

  // BUSINESS INSIGHTS
  addHeading("2. Business Insights");

  if (analysis.business_insights?.length) {
    addTable(
      ["Insight", "Value"],
      analysis.business_insights.map((item) => [
        item.title || "Insight",
        item.value !== undefined
          ? String(item.value)
          : item.description || "-",
      ])
    );
  } else {
    addText("No business insights available.");
  }

  // NUMERIC SUMMARY
  addHeading("3. Numeric Data Summary");

  const numericRows = Object.entries(
    analysis.numeric_summary || {}
  ).map(([column, statistics]) => [
    column,
    ...Object.values(statistics).map((value) => String(value)),
  ]);

  const numericHeaders = [
    "Column",
    ...Object.keys(
      Object.values(analysis.numeric_summary || {})[0] || {}
    ),
  ];

  if (numericRows.length) {
    addTable(numericHeaders, numericRows);
  } else {
    addText("No numeric summary available.");
  }

  // CATEGORICAL SUMMARY
  addHeading("4. Categorical Data Summary");

  const categoricalRows = [];

  Object.entries(analysis.categorical_summary || {}).forEach(
    ([column, values]) => {
      Object.entries(values).forEach(([value, count]) => {
        categoricalRows.push([column, value, String(count)]);
      });
    }
  );

  if (categoricalRows.length) {
    addTable(
      ["Column", "Category", "Count"],
      categoricalRows
    );
  } else {
    addText("No categorical summary available.");
  }

  // LANGGRAPH REPORT
  addHeading("5. LangGraph Multi-Agent Report");

  if (multiAgentReport) {
    if (multiAgentReport.title) {
      addText(multiAgentReport.title);
    }

    if (multiAgentReport.data_analysis) {
      addHeading("Data Analyst Findings");
      addText(
        JSON.stringify(multiAgentReport.data_analysis, null, 2)
      );
    }

    if (multiAgentReport.business_insights?.length) {
      addHeading("Business Analyst Findings");

      multiAgentReport.business_insights.forEach((item, index) => {
        addText(
          `${index + 1}. ${
            typeof item === "string"
              ? item
              : JSON.stringify(item)
          }`
        );
      });
    }

    if (multiAgentReport.recommendations?.length) {
      addHeading("AI Recommendations");

      multiAgentReport.recommendations.forEach((item, index) => {
        addText(
          `${index + 1}. ${
            typeof item === "string"
              ? item
              : JSON.stringify(item)
          }`
        );
      });
    }
  } else {
    addText("LangGraph report is not available yet.");
  }

  // LATEST GEMINI RESPONSE
  const latestAnswer = [...chatMessages]
    .reverse()
    .find((message) => message.role === "assistant");

  if (latestAnswer) {
    addHeading("6. Latest Gemini AI Analysis");
    addText(latestAnswer.content);
  }

  // PAGE NUMBERS
  const pageCount = doc.internal.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);

    doc.text(
      `DataPilot AI | Page ${i} of ${pageCount}`,
      14,
      290
    );
  }

  // DOWNLOAD
  const filename = (dataset.filename || "dataset")
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-z0-9_-]/gi, "_");

  doc.save(`${filename}_DataPilot_Report.pdf`);
}


  // ----------------------------------
  // 4. DASHBOARD UI
  // ----------------------------------

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 md:p-10">

      
{/* PROFESSIONAL DASHBOARD HEADER */}

<header className="mb-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">

  <div className="flex items-center gap-4">

    <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-4 rounded-2xl shadow-lg shadow-blue-900/30">
      <span className="text-3xl">📊</span>
    </div>

    <div>
      <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
        DataPilot AI
      </h1>

      <p className="text-slate-400 mt-2 text-sm md:text-base">
        Intelligent Business Analytics & AI-Powered Decision Support
      </p>
    </div>

  </div>

  <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 px-4 py-3 rounded-xl w-fit">

    <span className="h-2.5 w-2.5 rounded-full bg-green-400"></span>

    <span className="text-sm text-green-400 font-semibold">
      Dashboard Active
    </span>

  </div>

</header>


      {/* UPLOAD SECTION */}

      <section className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">

        <h2 className="text-xl font-semibold">
          Upload Your Dataset
        </h2>

        <p className="text-slate-400 mt-2">
          Upload your business data in CSV or Excel format.
        </p>

        
{/* PROFESSIONAL DRAG AND DROP UPLOAD AREA */}

<div
  onDragOver={(e) => e.preventDefault()}
  onDrop={(e) => {
    e.preventDefault();

    const file = e.dataTransfer.files?.[0];

    if (file) {
      fileInputRef.current.files = e.dataTransfer.files;
      setSelectedFile(file);
      setDataset(null);
      setAnalysis(null);
      setMultiAgentReport(null);
      setChatMessages([]);
      setError("");
    }
  }}
  onClick={() => fileInputRef.current?.click()}
  className="mt-6 border-2 border-dashed border-slate-600 hover:border-blue-500 bg-slate-950/50 hover:bg-blue-950/20 rounded-2xl p-8 md:p-12 text-center cursor-pointer transition duration-300"
>
  <div className="text-5xl mb-4">📂</div>

  <h3 className="text-lg font-bold text-white">
    Drag & Drop Your Dataset Here
  </h3>

  <p className="text-slate-400 text-sm mt-2">
    or click to browse files from your computer
  </p>

  <p className="text-slate-500 text-xs mt-3">
    Supported formats: CSV, XLSX, XLS
  </p>

  <input
    ref={fileInputRef}
    type="file"
    accept=".csv,.xlsx,.xls"
    onChange={(e) => {
      setSelectedFile(e.target.files?.[0] || null);
      setDataset(null);
      setAnalysis(null);
      setMultiAgentReport(null);
      setChatMessages([]);
      setError("");
    }}
    className="hidden"
  />

  {selectedFile && (
    <div className="mt-6 inline-flex items-center gap-3 bg-slate-800 border border-green-500/40 px-5 py-3 rounded-xl">
      <span className="text-2xl">📄</span>

      <div className="text-left">
        <p className="text-green-400 font-semibold text-sm">
          File Selected Successfully
        </p>
        <p className="text-slate-300 text-xs mt-1">
          {selectedFile.name}
        </p>
      </div>
    </div>
  )}
</div>


        <button
          onClick={uploadFile}
          disabled={loading !== ""}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-3 rounded-lg mt-5 font-semibold"
        >
          {loading === "upload" ? "Uploading..." : "Upload Dataset"}
        </button>

      </section>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="bg-red-900/30 border border-red-700 text-red-300 p-4 rounded-lg mt-6">
          {error}
        </div>
      )}

      {/* UPLOAD SUCCESS */}

      {dataset && (
        <section className="mt-8 bg-slate-900 border border-slate-800 p-6 rounded-2xl">

          <h2 className="text-xl font-bold text-green-400">
            Dataset Uploaded Successfully!
          </h2>

          <p className="text-slate-400 mt-2">
            File: {dataset.filename}
          </p>

          <div className="grid grid-cols-2 gap-4 mt-6">

            <div className="bg-slate-800 p-5 rounded-xl">
              <p className="text-slate-400">Total Rows</p>
              <h3 className="text-3xl font-bold mt-2">
                {formatNumber(dataset.rows)}
              </h3>
            </div>

            <div className="bg-slate-800 p-5 rounded-xl">
              <p className="text-slate-400">Total Columns</p>
              <h3 className="text-3xl font-bold mt-2">
                {formatNumber(dataset.columns)}
              </h3>
            </div>

          </div>

          {/* COLUMN NAMES */}

          <h3 className="text-lg font-semibold mt-8">
            Dataset Columns
          </h3>

          <div className="flex flex-wrap gap-2 mt-3">
            {dataset.column_names.map((column) => (
              <span
                key={column}
                className="bg-blue-600/20 text-blue-300 px-3 py-2 rounded-lg text-sm"
              >
                {column}
              </span>
            ))}
          </div>

          {/* DATA PREVIEW */}

          <h3 className="text-lg font-semibold mt-8">
            Dataset Preview
          </h3>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm text-left">

              <thead className="bg-slate-800">
                <tr>
                  {dataset.column_names.map((column) => (
                    <th key={column} className="p-3 whitespace-nowrap">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {dataset.preview.map((row, index) => (
                  <tr
                    key={index}
                    className="border-b border-slate-800"
                  >
                    {dataset.column_names.map((column) => (
                      <td key={column} className="p-3 whitespace-nowrap">
                        {row[column] ?? "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>

            </table>
          </div>

          {/* ANALYZE BUTTON */}

          <div className="mt-8">
            <button
              onClick={analyzeDataset}
              disabled={loading !== ""}
              className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-7 py-3 rounded-lg font-semibold"
            >
              {loading === "analyze"
                ? "Analyzing Dataset..."
                : "Analyze Dataset"}
            </button>

            <p className="text-slate-400 text-sm mt-3">
              Generate business insights and statistical analysis from your data.
            </p>
          </div>

        </section>
      )}

      {/* ANALYSIS RESULTS */}

      {analysis && (
        <section className="mt-10 space-y-8">

          <div>
            <h2 className="text-2xl font-bold text-purple-400">
              Dataset Analysis Results
            </h2>

            <p className="text-slate-400 mt-2">
              Your dataset has been analyzed successfully.
            </p>
          </div>

          {/* OVERVIEW */}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">

            {[
              {
                label: "Total Rows",
                value: analysis.dataset_overview.total_rows,
              },
              {
                label: "Total Columns",
                value: analysis.dataset_overview.total_columns,
              },
              {
                label: "Missing Cells",
                value: analysis.dataset_overview.missing_cells,
              },
              {
                label: "Duplicate Rows",
                value: analysis.dataset_overview.duplicate_rows,
              },
              {
                label: "Numeric Columns",
                value: analysis.dataset_overview.numeric_columns.length,
              },
              {
                label: "Categorical Columns",
                value: analysis.dataset_overview.categorical_columns.length,
              },
            ].map((item) => (
              
<div
  key={item.label}
  className="relative overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 hover:border-blue-500/60 p-5 rounded-2xl transition duration-300 hover:-translate-y-1 shadow-lg"
>
  <div className="flex items-center justify-between">

    <p className="text-slate-400 text-sm font-medium">
      {item.label}
    </p>

    <span className="text-2xl">
      {item.label === "Total Rows" ? "📦" :
       item.label === "Total Columns" ? "📊" :
       item.label === "Missing Cells" ? "⚠️" :
       item.label === "Duplicate Rows" ? "📋" :
       item.label === "Numeric Columns" ? "🔢" : "🏷️"}
    </span>

  </div>

  <h3 className="text-3xl md:text-4xl font-bold text-white mt-5">
    {formatNumber(item.value)}
  </h3>

  <div className="h-1 w-12 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mt-4"></div>

</div>

            ))}

          </div>

          {/* BUSINESS INSIGHTS */}

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">

            <h3 className="text-xl font-bold text-blue-400">
              Business Insights
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-5">

              {analysis.business_insights.map((item, index) => (
                <div
                  key={index}
                  className="bg-slate-800 p-5 rounded-xl"
                >
                  <p className="text-slate-400 text-sm">
                    {item.title}
                  </p>

                  <h3 className="text-xl font-bold mt-3 break-words">
                    {typeof item.value === "number"
                      ? formatNumber(item.value)
                      : item.value}
                  </h3>

                  {item.revenue !== undefined && (
                    <p className="text-green-400 mt-2 text-sm">
                      Revenue: {formatNumber(item.revenue)}
                    </p>
                  )}
                </div>
              ))}

              {analysis.business_insights.length === 0 && (
                <p className="text-slate-400">
                  No business-specific insights found for this dataset.
                </p>
              )}

            </div>
          </div>

          {/* NUMERIC SUMMARY */}

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">

            <h3 className="text-xl font-bold text-blue-400">
              Numeric Data Summary
            </h3>

            <div className="overflow-x-auto mt-5">

              <table className="w-full text-sm text-left">

                <thead className="bg-slate-800">
                  <tr>
                    <th className="p-3">Statistic</th>

                    {Object.keys(
                      analysis.numeric_summary[
                        Object.keys(analysis.numeric_summary)[0]
                      ] || {}
                    ).map((statistic) => (
                      <th key={statistic} className="p-3">
                        {statistic}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {Object.entries(analysis.numeric_summary).map(
                    ([column, statistics]) => (
                      <tr key={column} className="border-b border-slate-800">
                        <td className="p-3 font-semibold">
                          {column}
                        </td>

                        {Object.values(statistics).map((value, index) => (
                          <td key={index} className="p-3">
                            {formatNumber(value)}
                          </td>
                        ))}
                      </tr>
                    )
                  )}
                </tbody>

              </table>

              {Object.keys(analysis.numeric_summary).length === 0 && (
                <p className="text-slate-400">
                  No numeric columns available.
                </p>
              )}

            </div>
          </div>

          {/* CATEGORICAL SUMMARY */}

          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">

            <h3 className="text-xl font-bold text-blue-400">
              Categorical Data Summary
            </h3>

            {Object.entries(analysis.categorical_summary).map(
              ([column, values]) => (
                <div key={column} className="mt-6">

                  <h4 className="font-semibold text-white">
                    {column}
                  </h4>

                  <div className="flex flex-wrap gap-3 mt-3">

                    {Object.entries(values).map(([value, count]) => (
                      <div
                        key={value}
                        className="bg-slate-800 px-4 py-3 rounded-lg"
                      >
                        <p className="text-blue-300 font-semibold">
                          {value}
                        </p>

                        <p className="text-slate-400 text-sm mt-1">
                          Count: {count}
                        </p>
                      </div>
                    ))}

                  </div>
                </div>
              )
            )}

            {Object.keys(analysis.categorical_summary).length === 0 && (
              <p className="text-slate-400 mt-4">
                No categorical columns available.
              </p>
            )}

          </div>

        </section>
      )}

{/* INTERACTIVE CHARTS */}


{/* PROFESSIONAL INTERACTIVE CHARTS */}

{analysis?.chart_data && (
  <section className="mt-12 space-y-7">

    {/* SECTION HEADER */}
    <div>
      <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
        Interactive Data Visualizations
      </h2>

      <p className="text-slate-400 mt-2">
        Explore business performance through interactive analytics.
      </p>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

      {/* PRODUCT REVENUE BAR CHART */}
      {analysis.chart_data.product_revenue && (
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 hover:border-blue-500/50 rounded-2xl p-5 md:p-6 shadow-xl transition duration-300">

          <div className="mb-5">
            <p className="text-blue-400 text-sm font-semibold">
              PRODUCT PERFORMANCE
            </p>

            <h3 className="text-xl font-bold text-white mt-1">
              Revenue by Product
            </h3>

            <p className="text-slate-500 text-xs mt-1">
              Compare revenue generated by each product.
            </p>
          </div>

          <Plot
            data={[{
              x: analysis.chart_data.product_revenue.labels,
              y: analysis.chart_data.product_revenue.values,
              type: "bar",
              marker: {
                color: ["#6366f1", "#8b5cf6", "#a78bfa"],
                line: {
                  color: "#c4b5fd",
                  width: 1
                }
              },
              text: analysis.chart_data.product_revenue.values.map(
                value => Number(value).toLocaleString("en-IN")
              ),
              textposition: "auto",
              hovertemplate:
                "%{x}<br>Revenue: %{y:,.0f}<extra></extra>"
            }]}
            layout={{
              autosize: true,
              paper_bgcolor: "rgba(0,0,0,0)",
              plot_bgcolor: "rgba(0,0,0,0)",
              font: {
                color: "#cbd5e1",
                family: "Arial"
              },
              xaxis: {
                title: "Product",
                gridcolor: "rgba(51,65,85,0.3)"
              },
              yaxis: {
                title: "Revenue",
                gridcolor: "#334155",
                zeroline: false
              },
              margin: { t: 20, r: 15, b: 55, l: 65 },
              bargap: 0.4
            }}
            config={{
              responsive: true,
              displaylogo: false
            }}
            style={{ width: "100%", height: "340px" }}
            useResizeHandler
          />
        </div>
      )}

      {/* REGIONAL REVENUE DOUGHNUT CHART */}
      {analysis.chart_data.region_revenue && (
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 hover:border-purple-500/50 rounded-2xl p-5 md:p-6 shadow-xl transition duration-300">

          <div className="mb-5">
            <p className="text-purple-400 text-sm font-semibold">
              REGIONAL PERFORMANCE
            </p>

            <h3 className="text-xl font-bold text-white mt-1">
              Revenue by Region
            </h3>

            <p className="text-slate-500 text-xs mt-1">
              Understand the contribution of each region.
            </p>
          </div>

          <Plot
            data={[{
              labels: analysis.chart_data.region_revenue.labels,
              values: analysis.chart_data.region_revenue.values,
              type: "pie",
              hole: 0.58,
              sort: false,
              textinfo: "percent",
              textposition: "inside",
              marker: {
                colors: [
                  "#6366f1",
                  "#8b5cf6",
                  "#06b6d4",
                  "#10b981",
                  "#f59e0b"
                ],
                line: {
                  color: "#0f172a",
                  width: 3
                }
              },
              hovertemplate:
                "%{label}<br>Revenue: %{value:,.0f}<br>Share: %{percent}<extra></extra>"
            }]}
            layout={{
              autosize: true,
              paper_bgcolor: "rgba(0,0,0,0)",
              font: { color: "#e2e8f0" },
              showlegend: true,
              legend: {
                orientation: "h",
                x: 0.5,
                xanchor: "center",
                y: -0.12
              },
              margin: { t: 15, r: 15, b: 65, l: 15 }
            }}
            config={{
              responsive: true,
              displaylogo: false
            }}
            style={{ width: "100%", height: "340px" }}
            useResizeHandler
          />
        </div>
      )}

      {/* MONTHLY REVENUE LINE CHART */}
      {analysis.chart_data.monthly_revenue && (
        <div className="xl:col-span-2 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 hover:border-green-500/50 rounded-2xl p-5 md:p-6 shadow-xl transition duration-300">

          <div className="mb-5">
            <p className="text-green-400 text-sm font-semibold">
              REVENUE TRENDS
            </p>

            <h3 className="text-xl font-bold text-white mt-1">
              Monthly Revenue Analysis
            </h3>

            <p className="text-slate-500 text-xs mt-1">
              Track how revenue changes over time.
            </p>
          </div>

          <Plot
            data={[{
              x: analysis.chart_data.monthly_revenue.labels,
              y: analysis.chart_data.monthly_revenue.values,
              type: "scatter",
              mode: "lines+markers",
              line: {
                color: "#22c55e",
                width: 4,
                shape: "spline"
              },
              marker: {
                color: "#4ade80",
                size: 10,
                line: {
                  color: "#14532d",
                  width: 2
                }
              },
              fill: "tozeroy",
              fillcolor: "rgba(34,197,94,0.08)",
              hovertemplate:
                "%{x}<br>Revenue: %{y:,.0f}<extra></extra>"
            }]}
            layout={{
              autosize: true,
              paper_bgcolor: "rgba(0,0,0,0)",
              plot_bgcolor: "rgba(0,0,0,0)",
              font: {
                color: "#cbd5e1",
                family: "Arial"
              },
              xaxis: {
                title: "Month",
                gridcolor: "rgba(51,65,85,0.3)"
              },
              yaxis: {
                title: "Revenue",
                gridcolor: "#334155",
                zeroline: false
              },
              margin: { t: 20, r: 20, b: 55, l: 70 },
              hovermode: "x unified"
            }}
            config={{
              responsive: true,
              displaylogo: false
            }}
            style={{ width: "100%", height: "360px" }}
            useResizeHandler
          />
        </div>
      )}

    </div>
  </section>
)}


{/* DOWNLOAD PDF REPORT */}

{dataset && analysis && (
  <div className="mt-8 flex justify-end">
    <button
      onClick={downloadPDFReport}
      className="bg-green-600 hover:bg-green-700 px-6 py-3 rounded-xl font-semibold transition"
    >
      📄 Download PDF Report
    </button>
  </div>
)}


{/* PROFESSIONAL LANGGRAPH MULTI-AGENT REPORT */}

{multiAgentReport && (
  <section className="mt-12 space-y-7">

    {/* REPORT HEADER */}
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">

      <div>
        <p className="text-green-400 text-sm font-semibold tracking-wider">
          AI-POWERED BUSINESS INTELLIGENCE
        </p>

        <h2 className="text-2xl md:text-3xl font-extrabold text-white mt-2">
          LangGraph Multi-Agent Report
        </h2>

        <p className="text-slate-400 mt-2">
          Collaborative analysis generated by four specialized AI workflow agents.
        </p>
      </div>

      <div className="flex items-center gap-2 bg-green-950/50 border border-green-500/30 px-4 py-3 rounded-xl w-fit">
        <span className="h-2.5 w-2.5 bg-green-400 rounded-full"></span>
        <span className="text-green-400 text-sm font-semibold">
          Workflow Completed
        </span>
      </div>

    </div>

    {/* AGENT WORKFLOW */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">

      {[
        {
          name: "Data Analyst",
          icon: "📊",
          color: "blue"
        },
        {
          name: "Business Analyst",
          icon: "📈",
          color: "purple"
        },
        {
          name: "Recommendation Agent",
          icon: "💡",
          color: "green"
        },
        {
          name: "Report Generator",
          icon: "📑",
          color: "orange"
        }
      ].map((agent, index) => (
        <div
          key={agent.name}
          className="bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-green-500/40 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-2xl">{agent.icon}</span>
            <span className="text-green-400 text-xs font-semibold">
              ✓ Complete
            </span>
          </div>

          <p className="text-white text-sm font-semibold">
            {agent.name}
          </p>

          <p className="text-slate-500 text-xs mt-1">
            Agent {index + 1}
          </p>
        </div>
      ))}

    </div>

    {/* REPORT OVERVIEW */}
    <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl">

      <div className="flex items-center gap-3 mb-6">
        <span className="text-2xl">📋</span>

        <div>
          <h3 className="text-xl font-bold text-blue-400">
            {multiAgentReport.title || "AI Business Analysis Report"}
          </h3>

          <p className="text-slate-500 text-sm mt-1">
            Dataset overview and key information
          </p>
        </div>
      </div>

      {multiAgentReport.dataset_overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

          {Object.entries(multiAgentReport.dataset_overview).map(
            ([key, value]) => (
              <div
                key={key}
                className="bg-slate-800/80 border border-slate-700/60 p-4 rounded-xl hover:border-blue-500/40 transition"
              >
                <p className="text-slate-400 text-xs uppercase tracking-wider">
                  {key.replaceAll("_", " ")}
                </p>

                
<div className="mt-3">
  {Array.isArray(value) ? (
    <div className="flex flex-wrap gap-2">
      {value.map((item, index) => (
        <span
          key={index}
          className="bg-blue-500/10 border border-blue-500/20 text-blue-300 px-3 py-1 rounded-lg text-sm"
        >
          {String(item)}
        </span>
      ))}
    </div>
  ) : value !== null && typeof value === "object" ? (
    <div className="space-y-2">
      {Object.entries(value).map(([subKey, subValue]) => (
        <div
          key={subKey}
          className="flex justify-between gap-3 text-sm"
        >
          <span className="text-slate-400">
            {subKey}
          </span>
          <span className="text-white font-semibold">
            {String(subValue)}
          </span>
        </div>
      ))}
    </div>
  ) : (
    <p className="text-white font-bold text-2xl">
      {String(value)}
    </p>
  )}
</div>

              </div>
            )
          )}

        </div>
      )}
    </div>

    {/* DATA ANALYST FINDINGS */}
    {multiAgentReport.data_analysis && (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">

        <div className="flex items-center gap-3 mb-6">
          <div className="bg-blue-500/10 p-3 rounded-xl text-2xl">
            📊
          </div>

          <div>
            <h3 className="text-xl font-bold text-blue-400">
              Data Analyst Findings
            </h3>

            <p className="text-slate-500 text-sm">
              Statistical analysis and dataset observations
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

          {Object.entries(multiAgentReport.data_analysis).map(
            ([key, value]) => (
              <div
                key={key}
                className="bg-slate-800 p-4 rounded-xl border border-slate-700/50"
              >
                <p className="text-slate-400 text-sm capitalize">
                  {key.replaceAll("_", " ")}
                </p>

                <p className="text-slate-100 mt-2 font-medium break-words">
                  {typeof value === "object" && value !== null
                    ? JSON.stringify(value, null, 2)
                    : String(value)}
                </p>
              </div>
            )
          )}

        </div>
      </div>
    )}

    {/* BUSINESS ANALYST INSIGHTS */}
    {Array.isArray(multiAgentReport.business_insights) && (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">

        <div className="flex items-center gap-3 mb-6">
          <div className="bg-purple-500/10 p-3 rounded-xl text-2xl">
            📈
          </div>

          <div>
            <h3 className="text-xl font-bold text-purple-400">
              Business Analyst Insights
            </h3>

            <p className="text-slate-500 text-sm">
              Important patterns and business performance observations
            </p>
          </div>
        </div>

        <div className="space-y-3">

          {multiAgentReport.business_insights.map((item, index) => (
            <div
              key={index}
              className="flex gap-4 bg-slate-800/80 border border-slate-700/50 p-4 rounded-xl hover:border-purple-500/40 transition"
            >
              <div className="flex-shrink-0 bg-purple-500/20 text-purple-300 w-9 h-9 rounded-lg flex items-center justify-center font-bold">
                {index + 1}
              </div>

              <p className="text-slate-200 leading-relaxed pt-1 break-words">
                {typeof item === "string"
                  ? item
                  : item.title
                    ? `${item.title}: ${item.description || item.value || ""}`
                    : JSON.stringify(item)}
              </p>
            </div>
          ))}

        </div>
      </div>
    )}

    {/* AI RECOMMENDATIONS */}
    {Array.isArray(multiAgentReport.recommendations) && (
      <div className="bg-gradient-to-br from-green-950/40 to-slate-900 border border-green-500/20 rounded-2xl p-6 shadow-xl">

        <div className="flex items-center gap-3 mb-6">
          <div className="bg-green-500/10 p-3 rounded-xl text-2xl">
            💡
          </div>

          <div>
            <h3 className="text-xl font-bold text-green-400">
              AI Business Recommendations
            </h3>

            <p className="text-slate-400 text-sm">
              Actionable suggestions based on the dataset analysis
            </p>
          </div>
        </div>

        <div className="space-y-3">

          {multiAgentReport.recommendations.map((item, index) => (
            <div
              key={index}
              className="flex gap-4 bg-slate-900/80 border border-green-500/10 p-4 rounded-xl hover:border-green-500/40 transition"
            >
              <span className="text-green-400 text-xl flex-shrink-0">
                ✓
              </span>

              <p className="text-slate-200 leading-relaxed break-words">
                {typeof item === "string"
                  ? item
                  : item.title
                    ? `${item.title}: ${item.description || item.value || ""}`
                    : JSON.stringify(item)}
              </p>
            </div>
          ))}

        </div>
      </div>
    )}

  </section>
)}



{/* GEMINI AI CHAT ASSISTANT */}

{dataset && (
  <section className="mt-12 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">

    {/* ASSISTANT HEADER */}
    <div className="p-6 border-b border-slate-800 bg-gradient-to-r from-purple-950/40 to-slate-900">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        <div className="flex items-center gap-4">

          <div className="bg-gradient-to-br from-purple-500 to-blue-600 p-4 rounded-2xl text-2xl shadow-lg shadow-purple-900/30">
            ✨
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-white">
              DataPilot AI Assistant
            </h2>

            <p className="text-slate-400 text-sm mt-1">
              Your intelligent business analytics companion
            </p>
          </div>

        </div>

        <div className="flex items-center gap-2 bg-green-950/40 border border-green-500/20 px-4 py-2 rounded-full w-fit">
          <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          <span className="text-green-400 text-xs font-semibold">
            {chatLoading ? "Analyzing..." : "Gemini AI Ready"}
          </span>
        </div>

      </div>

    </div>

    <div className="p-6">

      {/* SUGGESTED QUESTIONS */}
      <div className="mb-6">

        <div className="flex items-center gap-2 mb-3">
          <span>💡</span>
          <p className="text-slate-300 text-sm font-semibold">
            Suggested Business Questions
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

          {[
            "Which product generates the highest revenue?",
            "Which region performs best?",
            "What are the key business findings?",
            "Give me three business recommendations."
          ].map((question) => (

            <button
              key={question}
              type="button"
              onClick={() => askGemini(question)}
              disabled={chatLoading}
              className="text-left text-sm text-slate-300 bg-slate-800/80 border border-slate-700 px-4 py-3 rounded-xl hover:bg-purple-900/40 hover:border-purple-500/50 hover:text-white transition-all duration-200 disabled:opacity-40"
            >
              <span className="text-purple-400 mr-2">↗</span>
              {question}
            </button>

          ))}

        </div>

      </div>

      {/* CHAT WINDOW */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 min-h-64 max-h-[550px] overflow-y-auto space-y-5">

        {/* EMPTY CHAT */}
        {chatMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center text-center py-12">

            <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-5 text-4xl mb-4">
              🤖
            </div>

            <h3 className="text-xl font-bold text-white">
              Hello! I'm your AI Business Analyst.
            </h3>

            <p className="text-slate-400 text-sm mt-2 max-w-md">
              I've got your dataset. Ask me questions about revenue,
              product performance, regional trends, or business
              recommendations.
            </p>

          </div>
        )}

        {/* CHAT HISTORY */}
        {chatMessages.map((message, index) => (

          <div
            key={index}
            className={`flex gap-3 ${
              message.role === "user"
                ? "justify-end"
                : "justify-start"
            }`}
          >

            {/* AI AVATAR */}
            {message.role !== "user" && (
              <div className="flex-shrink-0 w-9 h-9 bg-purple-600 rounded-xl flex items-center justify-center text-lg">
                ✨
              </div>
            )}

            {/* MESSAGE BUBBLE */}
            <div
              className={`max-w-[90%] sm:max-w-[85%] rounded-2xl p-4 shadow-lg ${
                message.role === "user"
                  ? "bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-tr-sm"
                  : "bg-slate-800 border border-slate-700/70 text-slate-200 rounded-tl-sm"
              }`}
            >

              <p className="text-xs font-bold mb-3 opacity-70">
                {message.role === "user"
                  ? "YOU"
                  : "DATAPILOT AI"}
              </p>

              <div className="text-sm leading-7 break-words">

                <ReactMarkdown
                  components={{
                    h1: ({ children }) => (
                      <h1 className="text-xl font-bold mb-3 text-white">
                        {children}
                      </h1>
                    ),

                    h2: ({ children }) => (
                      <h2 className="text-lg font-bold mt-4 mb-2 text-purple-300">
                        {children}
                      </h2>
                    ),

                    h3: ({ children }) => (
                      <h3 className="font-bold mt-3 mb-2 text-blue-300">
                        {children}
                      </h3>
                    ),

                    p: ({ children }) => (
                      <p className="mb-3 last:mb-0 leading-7">
                        {children}
                      </p>
                    ),

                    li: ({ children }) => (
                      <li className="ml-5 list-disc mb-2">
                        {children}
                      </li>
                    ),

                    strong: ({ children }) => (
                      <strong className="font-bold text-white">
                        {children}
                      </strong>
                    ),

                    code: ({ children }) => (
                      <code className="bg-slate-950 px-2 py-1 rounded text-purple-300">
                        {children}
                      </code>
                    )
                  }}
                >
                  {message.content}
                </ReactMarkdown>

              </div>

            </div>

            {/* USER AVATAR */}
            {message.role === "user" && (
              <div className="flex-shrink-0 w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center text-sm font-bold">
                U
              </div>
            )}

          </div>

        ))}

        {/* LOADING INDICATOR */}
        {chatLoading && (
          <div className="flex items-center gap-3">

            <div className="w-9 h-9 bg-purple-600 rounded-xl flex items-center justify-center">
              ✨
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-2xl rounded-tl-sm p-4">

              <p className="text-purple-300 text-sm mb-2">
                Gemini is analyzing your dataset...
              </p>

              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:150ms]"></span>
                <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce [animation-delay:300ms]"></span>
              </div>

            </div>

          </div>
        )}

      </div>

      {/* ERROR MESSAGE */}
      {chatError && (
        <div className="mt-4 bg-red-950/40 border border-red-500/30 text-red-300 p-4 rounded-xl text-sm">
          <span className="font-bold">⚠ AI Assistant Error: </span>
          {chatError}
        </div>
      )}

      {/* CHAT INPUT */}
      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          askGemini();
        }}
      >

        <div className="flex flex-col sm:flex-row gap-3 bg-slate-800/70 border border-slate-700 focus-within:border-purple-500 rounded-2xl p-2 transition">

          <input
            type="text"
            value={chatQuestion}
            onChange={(e) => setChatQuestion(e.target.value)}
            placeholder="Ask anything about your business dataset..."
            disabled={chatLoading}
            className="flex-1 bg-transparent text-white placeholder-slate-500 px-4 py-3 outline-none text-sm disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={chatLoading || !chatQuestion.trim()}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white px-7 py-3 rounded-xl font-bold text-sm transition-all shadow-lg shadow-purple-900/20"
          >
            {chatLoading ? "Thinking..." : "Ask AI ✨"}
          </button>

        </div>

      </form>

      {/* FOOTER */}
      <div className="flex flex-col sm:flex-row justify-between gap-2 mt-4">

        <p className="text-xs text-slate-500">
          Powered by Google Gemini AI
        </p>

        <p className="text-xs text-slate-500">
          Context-aware Business Intelligence Assistant
        </p>

      </div>

    </div>

  </section>
)}


      {/* FOOTER */}

      <footer className="text-center text-slate-500 text-sm mt-16 pb-5">
        DataPilot AI | Intelligent Business Data Analysis
      </footer>

    </div>
  );
}

export default App;
