import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from "recharts";

/*
  Frontend single-file app for the hackathon.
  UI: Neon/glow styles in styles.css
*/

const API_BASE = "http://localhost:5000/api";

export default function App() {
  // form state
  const [physics, setPhysics] = useState(95);
  const [chemistry, setChemistry] = useState(95);
  const [mathsOrBio, setMathsOrBio] = useState(95);
  const [stream, setStream] = useState("Engineering"); // Engineering or Medical
  const [board, setBoard] = useState("State");
  const [category, setCategory] = useState("General");
  const [csMode, setCsMode] = useState(false);

  // results
  const [cutoff, setCutoff] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [trend, setTrend] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [savedMsg, setSavedMsg] = useState("");
  const [savedList, setSavedList] = useState([]);

  // fetch saved entries (admin preview)
  const fetchSaved = async () => {
    try {
      const res = await axios.get(`${API_BASE}/saved`);
      if (res.data.success) setSavedList(res.data.saved.reverse());
    } catch (err) {
      // ignore
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  async function handleCalculate(e) {
    e && e.preventDefault();
    const payload = {
      physics,
      chemistry,
      mathsOrBio,
      stream,
      board,
      category,
      csMode
    };
    try {
      const res = await axios.post(`${API_BASE}/calculate`, payload);
      if (res.data && res.data.success) {
        setCutoff(res.data.cutoff);
        setRecommendations(res.data.recommendations || []);
        setTrend(res.data.trend || []);
        setSavedMsg("");
      }
    } catch (err) {
      alert("Calculation failed. Is the backend running on port 5000?");
    }
  }

  async function handlePredict() {
    try {
      const res = await axios.post(`${API_BASE}/predict`, { stream });
      if (res.data && res.data.success) {
        setPrediction(res.data);
      } else {
        setPrediction(null);
        alert(res.data.message || "Prediction not available.");
      }
    } catch (err) {
      alert("Prediction failed. Is the backend running?");
    }
  }

  async function handleSave() {
    if (cutoff === null) {
      alert("Please calculate cutoff first.");
      return;
    }
    const payload = {
      physics,
      chemistry,
      mathsOrBio,
      stream,
      board,
      category,
      cutoff,
      note: "Saved from frontend"
    };
    try {
      const res = await axios.post(`${API_BASE}/save`, payload);
      if (res.data && res.data.success) {
        setSavedMsg("Saved successfully.");
        fetchSaved();
      } else {
        setSavedMsg("Save failed.");
      }
    } catch (err) {
      setSavedMsg("Save error.");
    }
  }

  // small helper to render neon cards
  function RecommendationCard({ rec }) {
    return (
      <div className="neon-card">
        <div className="card-header">{rec.name}</div>
        <div className="card-body">
          <div>Expected Range: {rec.min} - {rec.max}</div>
          <div className="confidence">Confidence: {rec.confidence}%</div>
          <div className="glow-button" onClick={() => alert(`${rec.name} selected`)}>View</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="hero">
        <h1 className="neon-title">12th Cutoff Calculator & Predictor</h1>
        <p className="tagline">Hi! I'm your Lovable AI assistant — here to help you explore possible cutoffs and colleges ✨</p>
      </header>

      <main className="container">
        <section className="panel">
          <form onSubmit={handleCalculate} className="form">
            <h2 className="panel-title">Enter your marks</h2>

            <label>Physics (out of 100)
              <input type="number" value={physics} onChange={(e) => setPhysics(Number(e.target.value))} min="0" max="100" />
            </label>

            <label>Chemistry (out of 100)
              <input type="number" value={chemistry} onChange={(e) => setChemistry(Number(e.target.value))} min="0" max="100" />
            </label>

            <label>{stream === "Engineering" ? "Mathematics (out of 100)" : "Biology (out of 100)"}
              <input type="number" value={mathsOrBio} onChange={(e) => setMathsOrBio(Number(e.target.value))} min="0" max="100" />
            </label>

            <label>Stream
              <select value={stream} onChange={(e) => setStream(e.target.value)}>
                <option>Engineering</option>
                <option>Medical</option>
              </select>
            </label>

            <label>12th Board
              <select value={board} onChange={(e) => setBoard(e.target.value)}>
                <option>State</option>
                <option>CBSE</option>
                <option>ICSE</option>
                <option>Others</option>
              </select>
            </label>

            <label>Category / Reservation
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>General</option>
                <option>OBC</option>
                <option>SC</option>
                <option>ST</option>
              </select>
            </label>

            <label className="csmode">
              <input type="checkbox" checked={csMode} onChange={(e) => setCsMode(e.target.checked)} />
              CS Cutoff mode (special)
            </label>

            <div className="actions">
              <button type="submit" className="neon-btn">Calculate Cutoff</button>
              <button type="button" className="neon-btn alt" onClick={handlePredict}>Predict</button>
              <button type="button" className="neon-btn save" onClick={handleSave}>Save</button>
            </div>

            <div className="disclaimer">This tool is for educational purposes only.</div>
            <div className="saved-msg">{savedMsg}</div>
          </form>
        </section>

        <section className="panel results">
          <h2 className="panel-title">Results</h2>

          <div className="result-row">
            <div className="result-card glow">
              <div className="label">Calculated Cutoff</div>
              <div className="value">{cutoff !== null ? cutoff : "--"}</div>
            </div>

            <div className="result-card glow">
              <div className="label">Top Recommendation</div>
              <div className="value">{recommendations[0] ? recommendations[0].name : "--"}</div>
            </div>
          </div>

          <div className="rec-list">
            {recommendations.length ? recommendations.map((r, i) => <RecommendationCard rec={r} key={i} />) : <div className="muted">No recommendations yet. Calculate to see suggestions.</div>}
          </div>

          <div className="chart">
            <h3>Cutoff Trend</h3>
            {trend && trend.length ? (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={trend.map(t => ({ year: t.year, cutoff: t.cutoff }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="cutoff" stroke="#00ffea" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="muted">No trend data.</div>}
          </div>

          <div className="prediction">
            <h3>Prediction</h3>
            {prediction ? (
              <div>
                <div>Predicted cutoff (next): <strong>{prediction.predicted}</strong></div>
                <div className="muted">Model slope: {prediction.model.slope}, intercept: {prediction.model.intercept}</div>
                <div className="future">
                  {prediction.future.map((f) => (
                    <div key={f.year} className="future-item">
                      {f.year}: {f.cutoff}
                    </div>
                  ))}
                </div>
              </div>
            ) : <div className="muted">Press Predict to get a model-based prediction.</div>}
          </div>
        </section>

        <section className="panel admin">
          <h2 className="panel-title">Admin - Saved Calculations</h2>
          <div className="saved-list">
            {savedList.length ? savedList.map((s, i) => (
              <div className="saved-item" key={i}>
                <div><strong>{s.cutoff}</strong> — {s.stream} — {new Date(s.timestamp).toLocaleString()}</div>
                <div className="muted">Marks: P {s.physics} C {s.chemistry} M/B {s.mathsOrBio} | {s.board} | {s.category}</div>
              </div>
            )) : <div className="muted">No saved entries yet.</div>}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div>💡 Friendly reminder: This tool is for educational purposes only.</div>
        <div className="credits">Lovable AI · Neon UI</div>
      </footer>
    </div>
  );
}
