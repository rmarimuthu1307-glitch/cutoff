// Backend server for 12th Cutoff Calculator & Predictor
// NOTE: Before deploying for real users, add proper authentication, rate-limiting,
// input validation, and sanitization. Consider using HTTPS, helmet, JWT/OAuth, and a DB.

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const bodyParser = require("body-parser");

const app = express();
const PORT = process.env.PORT || 5000;
const DATA_PATH = path.join(__dirname, "data.json");

app.use(cors());
app.use(bodyParser.json());

// Utility: read data.json
function readData() {
  try {
    const raw = fs.readFileSync(DATA_PATH, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading data.json:", err);
    return { historical: [], colleges: [], saved: [] };
  }
}

// Utility: write data.json (sync for simplicity)
function writeData(obj) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(obj, null, 2), "utf8");
}

// GET /api/history - returns historical cutoff data
app.get("/api/history", (req, res) => {
  const data = readData();
  res.json({ success: true, historical: data.historical });
});

// POST /api/calculate - calculate cutoff based on input formula and return recommender
app.post("/api/calculate", (req, res) => {
  const payload = req.body || {};
  // Expected fields: physics, chemistry, mathsOrBio, stream ("Engineering"|"Medical"), board, category, csMode (optional)
  const p = Number(payload.physics) || 0;
  const c = Number(payload.chemistry) || 0;
  const m = Number(payload.mathsOrBio) || 0;
  const stream = payload.stream || "Engineering";
  const board = payload.board || "State";
  const category = payload.category || "General";

  // Calculation
  let cutoff = 0;
  if (stream.toLowerCase().includes("eng")) {
    // Engineering = (P/2) + (C/2) + Maths
    cutoff = p / 2 + c / 2 + m;
  } else {
    // Medical/Bio = (P/2) + (C/2) + Biology
    cutoff = p / 2 + c / 2 + m;
  }

  // Round
  cutoff = Math.round(cutoff * 10) / 10;

  // Simple recommender: match colleges from data.json by range, compute confidence
  const data = readData();
  const colleges = data.colleges || [];
  const recommendations = colleges
    .map((col) => {
      // distance from the range midpoint
      const mid = (col.min + col.max) / 2;
      const dist = Math.abs(mid - cutoff);
      // confidence: scaled from 0-100, closer => higher
      let confidence = Math.max(0, 100 - Math.round((dist / (col.max - col.min + 1)) * 50));
      // if cutoff inside range, boost confidence
      if (cutoff >= col.min && cutoff <= col.max) confidence = Math.max(confidence, 70);
      return {
        name: col.name,
        min: col.min,
        max: col.max,
        confidence
      };
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 6);

  // prepare response
  const response = {
    success: true,
    input: { physics: p, chemistry: c, mathsOrBio: m, stream, board, category },
    cutoff,
    recommendations,
    disclaimer: "This tool is for educational purposes only."
  };

  // Also return small trend slice for frontend chart (last few historical + current)
  const hist = data.historical
    .filter((h) => h.stream.toLowerCase().includes(stream.toLowerCase().slice(0, 3)))
    .slice(-6);
  response.trend = hist.concat([{ year: new Date().getFullYear(), stream, cutoff }]);

  res.json(response);
});

// POST /api/predict - simple linear regression prediction based on historical data
app.post("/api/predict", (req, res) => {
  const payload = req.body || {};
  // Accept stream and optionally targetYear
  const stream = payload.stream || "Engineering";
  const targetYear = Number(payload.year) || new Date().getFullYear() + 1;

  const data = readData();
  const hist = data.historical.filter((h) =>
    h.stream.toLowerCase().includes(stream.toLowerCase().slice(0, 3))
  );

  if (!hist.length) {
    return res.json({ success: false, message: "Not enough historical data for prediction." });
  }

  // Linear regression (least squares) on year vs cutoff
  const n = hist.length;
  const sumX = hist.reduce((s, v) => s + v.year, 0);
  const sumY = hist.reduce((s, v) => s + v.cutoff, 0);
  const sumXY = hist.reduce((s, v) => s + v.year * v.cutoff, 0);
  const sumX2 = hist.reduce((s, v) => s + v.year * v.year, 0);

  const denominator = n * sumX2 - sumX * sumX;
  let slope = 0;
  let intercept = 0;
  if (denominator !== 0) {
    slope = (n * sumXY - sumX * sumY) / denominator;
    intercept = (sumY - slope * sumX) / n;
  } else {
    slope = 0;
    intercept = sumY / n;
  }

  const predicted = slope * targetYear + intercept;
  const rounded = Math.round(predicted * 10) / 10;

  // Return small series of predicted next 3 years
  const future = [];
  for (let i = 0; i < 3; i++) {
    const y = targetYear + i;
    future.push({ year: y, stream, cutoff: Math.round((slope * y + intercept) * 10) / 10 });
  }

  res.json({
    success: true,
    stream,
    model: { slope: Math.round(slope * 10000) / 10000, intercept: Math.round(intercept * 100) / 100 },
    predicted: rounded,
    future
  });
});

// POST /api/save - save a calculation entry to data.json.saved
app.post("/api/save", (req, res) => {
  const entry = req.body || {};
  // Basic shape: { name(optional), physics, chemistry, mathsOrBio, stream, cutoff, category, board, timestamp }
  const data = readData();
  entry.timestamp = new Date().toISOString();
  data.saved = data.saved || [];
  data.saved.push(entry);
  try {
    writeData(data);
    res.json({ success: true, saved: entry });
  } catch (err) {
    console.error("Error saving entry:", err);
    res.status(500).json({ success: false, message: "Failed to save entry." });
  }
});

// GET /api/saved - retrieve saved calculation entries (admin panel)
app.get("/api/saved", (req, res) => {
  // TODO: Add authentication here before exposing saved entries (e.g. admin-only).
  const data = readData();
  res.json({ success: true, saved: data.saved || [] });
});

// GET /api/health
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Server running." });
});

// Start server
app.listen(PORT, () => {
  console.log(`Cutoff backend listening on port ${PORT}`);
});
