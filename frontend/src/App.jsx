import Plot from "react-plotly.js";
import ReactMarkdown from "react-markdown";
import { useState, useRef } from "react";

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
        "http://127.0.0.1:8000/upload",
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
        `http://127.0.0.1:8000/analyze/${encodeURIComponent(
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
      `http://127.0.0.1:8000/ask/${encodeURIComponent(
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

    setChatMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: data.answer,
      },
    ]);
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
  // 4. DASHBOARD UI
  // ----------------------------------

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 md:p-10">

      {/* HEADER */}

      <header className="mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-blue-400">
          DataPilot AI
        </h1>

        <p className="text-slate-400 mt-2">
          Your AI-powered Business Intelligence Assistant
        </p>
      </header>

      {/* UPLOAD SECTION */}

      <section className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">

        <h2 className="text-xl font-semibold">
          Upload Your Dataset
        </h2>

        <p className="text-slate-400 mt-2">
          Upload your business data in CSV or Excel format.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => {
            setSelectedFile(e.target.files?.[0] || null);
            setDataset(null);
            setAnalysis(null);
            setError("");
          }}
          className="mt-5 block w-full text-sm text-slate-300"
        />

        {selectedFile && (
          <p className="text-green-400 mt-3">
            Selected file: {selectedFile.name}
          </p>
        )}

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
                className="bg-slate-900 border border-slate-800 p-5 rounded-xl"
              >
                <p className="text-slate-400 text-sm">
                  {item.label}
                </p>

                <h3 className="text-3xl font-bold mt-2">
                  {formatNumber(item.value)}
                </h3>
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

{analysis?.chart_data && (
  <section className="mt-10 space-y-6">

    <div>
      <h2 className="text-2xl font-bold text-purple-400">
        Interactive Data Visualizations
      </h2>
      <p className="text-slate-400 mt-2">
        Explore your business performance through interactive charts.
      </p>
    </div>

    {/* PRODUCT REVENUE BAR CHART */}
    {analysis.chart_data.product_revenue && (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-xl font-bold text-blue-400 mb-4">
          Revenue by Product
        </h3>

        <Plot
          data={[{
            x: analysis.chart_data.product_revenue.labels,
            y: analysis.chart_data.product_revenue.values,
            type: "bar",
            marker: { color: "#8b5cf6" },
            hovertemplate: "%{x}: ₹%{y:,.0f}<extra></extra>"
          }]}
          layout={{
            autosize: true,
            paper_bgcolor: "#0f172a",
            plot_bgcolor: "#0f172a",
            font: { color: "#e2e8f0" },
            xaxis: { title: "Product" },
            yaxis: {
              title: "Revenue (₹)",
              gridcolor: "#334155"
            },
            margin: { t: 20, r: 20, b: 50, l: 70 }
          }}
          config={{ responsive: true }}
          style={{ width: "100%", height: "350px" }}
          useResizeHandler
        />
      </div>
    )}

    {/* REGION REVENUE PIE CHART */}
    {analysis.chart_data.region_revenue && (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-xl font-bold text-blue-400 mb-4">
          Revenue Distribution by Region
        </h3>

        <Plot
          data={[{
            labels: analysis.chart_data.region_revenue.labels,
            values: analysis.chart_data.region_revenue.values,
            type: "pie",
            hole: 0.4,
            textinfo: "label+percent",
            hovertemplate: "%{label}: ₹%{value:,.0f}<extra></extra>"
          }]}
          layout={{
            autosize: true,
            paper_bgcolor: "#0f172a",
            font: { color: "#e2e8f0" },
            margin: { t: 20, r: 20, b: 20, l: 20 }
          }}
          config={{ responsive: true }}
          style={{ width: "100%", height: "380px" }}
          useResizeHandler
        />
      </div>
    )}

    {/* MONTHLY REVENUE LINE CHART */}
    {analysis.chart_data.monthly_revenue && (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-xl font-bold text-blue-400 mb-4">
          Monthly Revenue Trend
        </h3>

        <Plot
          data={[{
            x: analysis.chart_data.monthly_revenue.labels,
            y: analysis.chart_data.monthly_revenue.values,
            type: "scatter",
            mode: "lines+markers",
            line: { color: "#22c55e", width: 3 },
            marker: { size: 9 },
            hovertemplate: "%{x}: ₹%{y:,.0f}<extra></extra>"
          }]}
          layout={{
            autosize: true,
            paper_bgcolor: "#0f172a",
            plot_bgcolor: "#0f172a",
            font: { color: "#e2e8f0" },
            xaxis: { title: "Month" },
            yaxis: {
              title: "Revenue (₹)",
              gridcolor: "#334155"
            },
            margin: { t: 20, r: 20, b: 50, l: 70 }
          }}
          config={{ responsive: true }}
          style={{ width: "100%", height: "350px" }}
          useResizeHandler
        />
      </div>
    )}

  </section>
)}

{/* GEMINI AI CHAT ASSISTANT */}

{dataset && (
  <section className="mt-10 bg-slate-900 border border-slate-800 rounded-2xl p-6">

    <div className="flex items-center gap-3 mb-6">
      <div className="bg-purple-600 p-3 rounded-xl text-xl">
        ✨
      </div>

      <div>
        <h2 className="text-2xl font-bold text-purple-400">
          DataPilot AI Assistant
        </h2>

        <p className="text-slate-400 text-sm">
          Ask questions about your uploaded business dataset.
        </p>
      </div>
    </div>

    {/* Suggested Questions */}

    <div className="mb-6">
      <p className="text-slate-400 text-sm mb-3">
        Try asking:
      </p>

      <div className="flex flex-wrap gap-2">

        {[
          "Which product generates the highest revenue?",
          "Which region performs best?",
          "What are the key business findings?",
          "Give me three business recommendations."
        ].map((question) => (
          <button
            key={question}
            onClick={() => askGemini(question)}
            disabled={chatLoading}
            className="text-sm bg-slate-800 hover:bg-purple-700 border border-slate-700 px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {question}
          </button>
        ))}

      </div>
    </div>

    {/* Chat Messages */}

    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 min-h-48 max-h-[500px] overflow-y-auto space-y-4">

      {chatMessages.length === 0 && (
        <div className="text-center py-12">
          <p className="text-3xl mb-3">🤖</p>

          <h3 className="text-lg font-semibold">
            Hello! I'm your AI Business Analyst.
          </h3>

          <p className="text-slate-400 text-sm mt-2">
            Ask me anything about your uploaded dataset.
          </p>
        </div>
      )}

      {chatMessages.map((message, index) => (
        <div
          key={index}
          className={`flex ${
            message.role === "user"
              ? "justify-end"
              : "justify-start"
          }`}
        >
          <div
            className={`max-w-[90%] rounded-xl p-4 ${
              message.role === "user"
                ? "bg-blue-700 text-white"
                : "bg-slate-800 text-slate-200"
            }`}
          >
            <p className="text-xs font-semibold mb-2 opacity-70">
              {message.role === "user" ? "You" : "DataPilot AI"}
            </p>

            <div className="text-sm whitespace-pre-wrap leading-7">
              <ReactMarkdown
  components={{
    h1: ({ children }) => (
      <h1 className="text-xl font-bold mb-3">{children}</h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-lg font-bold mt-4 mb-2">{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 className="font-bold mt-3 mb-2">{children}</h3>
    ),
    p: ({ children }) => (
      <p className="mb-3 leading-7">{children}</p>
    ),
    li: ({ children }) => (
      <li className="ml-5 list-disc mb-1">{children}</li>
    ),
  }}
>
  {message.content}
</ReactMarkdown>
            </div>
          </div>
        </div>
      ))}

      {chatLoading && (
        <div className="flex justify-start">
          <div className="bg-slate-800 rounded-xl p-4 text-purple-300 text-sm">
            ✨ Gemini is analyzing your question...
          </div>
        </div>
      )}

    </div>

    {/* Error Message */}

    {chatError && (
      <div className="mt-4 bg-red-900/30 border border-red-700 text-red-300 p-3 rounded-lg text-sm">
        {chatError}
      </div>
    )}

    {/* Chat Input */}

    <form
      className="flex flex-col sm:flex-row gap-3 mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        askGemini();
      }}
    >
      <input
        type="text"
        value={chatQuestion}
        onChange={(e) => setChatQuestion(e.target.value)}
        placeholder="Ask a business question..."
        disabled={chatLoading}
        className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-purple-500 disabled:opacity-50"
      />

      <button
        type="submit"
        disabled={chatLoading || !chatQuestion.trim()}
        className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 px-7 py-3 rounded-xl font-semibold"
      >
        {chatLoading ? "Thinking..." : "Ask AI ✨"}
      </button>
    </form>

    <p className="text-xs text-slate-500 mt-3">
      Powered by Gemini AI | Business intelligence assistant
    </p>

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
