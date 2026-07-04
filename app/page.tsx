"use client";

import { useState } from "react";
import type { Patient } from "./api/triage/route";

const DEFAULT_PATIENTS: Patient[] = [
  {
    id: "P001",
    name: "Alice Johnson",
    age: 72,
    diagnosis: "Bowel obstruction",
    comorbidities: ["Diabetes", "Hypertension"],
    bloodPressure: "145/95",
    heartRate: 112,
    oxygenSaturation: 91,
    temperature: 38.8,
    painLevel: 9,
    waitingDays: 2,
  },
  {
    id: "P002",
    name: "Bob Martinez",
    age: 45,
    diagnosis: "Gallstones (elective cholecystectomy)",
    comorbidities: [],
    bloodPressure: "118/78",
    heartRate: 76,
    oxygenSaturation: 98,
    temperature: 36.8,
    painLevel: 4,
    waitingDays: 42,
  },
  {
    id: "P003",
    name: "Carol Smith",
    age: 58,
    diagnosis: "Colorectal cancer (tumor resection)",
    comorbidities: ["Anaemia", "Obesity"],
    bloodPressure: "130/85",
    heartRate: 88,
    oxygenSaturation: 95,
    temperature: 37.2,
    painLevel: 6,
    waitingDays: 21,
  },
  {
    id: "P004",
    name: "David Lee",
    age: 34,
    diagnosis: "Acute appendicitis",
    comorbidities: [],
    bloodPressure: "122/80",
    heartRate: 105,
    oxygenSaturation: 97,
    temperature: 38.2,
    painLevel: 8,
    waitingDays: 1,
  },
];

const EMPTY_FORM = {
  name: "",
  age: "",
  diagnosis: "",
  comorbidities: "",
  bloodPressure: "",
  heartRate: "",
  oxygenSaturation: "",
  temperature: "",
  painLevel: "",
  waitingDays: "",
};

type TriageResult = {
  patientId: string;
  name: string;
  priorityScore: number;
  priorityLevel: string;
  assessment: string;
  recommendation: string;
};

const LEVEL_META: Record<string, { border: string; badge: string; glow: string }> = {
  CRITICAL: { border: "#F4365A", badge: "rgba(244,54,90,0.15)", glow: "0 0 12px rgba(244,54,90,0.35)" },
  HIGH:     { border: "#F4A535", badge: "rgba(244,165,53,0.15)", glow: "0 0 12px rgba(244,165,53,0.3)" },
  MEDIUM:   { border: "#0ECBBD", badge: "rgba(14,203,189,0.12)", glow: "0 0 12px rgba(14,203,189,0.25)" },
  LOW:      { border: "#4B7FCC", badge: "rgba(75,127,204,0.12)", glow: "none" },
};

function initials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

function Sparkbar({ value, max = 10 }: { value: number; max?: number }) {
  const pct = Math.min(100, (value / max) * 100);
  const color = pct >= 70 ? "#F4365A" : pct >= 50 ? "#F4A535" : pct >= 30 ? "#0ECBBD" : "#4B7FCC";
  return (
    <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 2, transition: "width 0.6s ease" }} />
    </div>
  );
}

function VitalChip({ label, value, unit, alert }: { label: string; value: string | number; unit?: string; alert?: boolean }) {
  return (
    <div style={{
      background: alert ? "rgba(244,54,90,0.1)" : "rgba(255,255,255,0.04)",
      border: `1px solid ${alert ? "rgba(244,54,90,0.35)" : "rgba(255,255,255,0.07)"}`,
      borderRadius: 8, padding: "8px 12px", flex: 1, minWidth: 80,
    }}>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: alert ? "#F4365A" : "#6B8FAF", marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 700, color: alert ? "#F4365A" : "#E8EFF7", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
        {value}{unit && <span style={{ fontSize: 11, fontWeight: 400, marginLeft: 2, color: "#6B8FAF" }}>{unit}</span>}
      </div>
    </div>
  );
}

function Field({
  label, name, value, onChange, type = "text", placeholder, min, max, step, required,
}: {
  label: string; name: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string; placeholder?: string; min?: number; max?: number; step?: number; required?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase", color: "#6B8FAF" }}>
        {label}{required && <span style={{ color: "#F4365A", marginLeft: 2 }}>*</span>}
      </label>
      <input
        name={name}
        value={value}
        onChange={onChange}
        type={type}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        required={required}
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 8,
          padding: "9px 12px",
          color: "#E8EFF7",
          fontSize: 14,
          outline: "none",
          width: "100%",
          fontVariantNumeric: "tabular-nums",
          fontFamily: "inherit",
        }}
        onFocus={(e) => { (e.target as HTMLInputElement).style.borderColor = "#0ECBBD"; }}
        onBlur={(e) => { (e.target as HTMLInputElement).style.borderColor = "rgba(255,255,255,0.1)"; }}
      />
    </div>
  );
}

let patientCounter = 5;

export default function Home() {
  const [patients, setPatients] = useState<Patient[]>(DEFAULT_PATIENTS);
  const [results, setResults] = useState<TriageResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<TriageResult | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  function handleFormChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  function addPatient(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const comorbidities = form.comorbidities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const newPatient: Patient = {
      id: `P${String(patientCounter++).padStart(3, "0")}`,
      name: form.name.trim(),
      age: Number(form.age),
      diagnosis: form.diagnosis.trim(),
      comorbidities,
      bloodPressure: form.bloodPressure.trim(),
      heartRate: Number(form.heartRate),
      oxygenSaturation: Number(form.oxygenSaturation),
      temperature: Number(form.temperature),
      painLevel: Number(form.painLevel),
      waitingDays: Number(form.waitingDays),
    };

    setPatients((prev) => [...prev, newPatient]);
    setResults([]);
    setSelected(null);
    setSelectedPatient(null);
    setForm(EMPTY_FORM);
    setShowForm(false);
  }

  function removePatient(id: string) {
    setPatients((prev) => prev.filter((p) => p.id !== id));
    setResults([]);
    setSelected(null);
    setSelectedPatient(null);
  }

  async function runTriage() {
    setLoading(true);
    setError("");
    setResults([]);
    setSelected(null);
    setSelectedPatient(null);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patients }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResults(data.results);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  const critCount = results.filter((r) => r.priorityLevel === "CRITICAL").length;
  const highCount = results.filter((r) => r.priorityLevel === "HIGH").length;
  const patientMap = Object.fromEntries(patients.map((p) => [p.id, p]));
  const avgWait = patients.length
    ? Math.round(patients.reduce((s, p) => s + p.waitingDays, 0) / patients.length)
    : 0;

  function selectResult(r: TriageResult) {
    setSelected(r);
    setSelectedPatient(patientMap[r.patientId] ?? null);
  }

  return (
    <div style={{ minHeight: "100vh", background: "#08131F", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif", color: "#E8EFF7", display: "flex", flexDirection: "column" }}>

      {/* Add Patient Modal */}
      {showForm && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}
        >
          <div style={{ background: "#0E2034", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16, width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#E8EFF7", letterSpacing: "-0.01em" }}>Add New Patient</h2>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#6B8FAF" }}>Enter patient details and current vitals</p>
              </div>
              <button onClick={() => setShowForm(false)} style={{ background: "rgba(255,255,255,0.06)", border: "none", borderRadius: 8, width: 32, height: 32, color: "#6B8FAF", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
            </div>

            <form onSubmit={addPatient} style={{ padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
              {/* Patient Info */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#0ECBBD", marginBottom: 12 }}>Patient Information</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <Field label="Full Name" name="name" value={form.name} onChange={handleFormChange} placeholder="e.g. John Smith" required />
                  </div>
                  <Field label="Age" name="age" value={form.age} onChange={handleFormChange} type="number" placeholder="45" min={0} max={120} required />
                  <Field label="Days Waiting" name="waitingDays" value={form.waitingDays} onChange={handleFormChange} type="number" placeholder="0" min={0} required />
                  <div style={{ gridColumn: "1 / -1" }}>
                    <Field label="Diagnosis / Condition" name="diagnosis" value={form.diagnosis} onChange={handleFormChange} placeholder="e.g. Acute appendicitis" required />
                  </div>
                  <div style={{ gridColumn: "1 / -1" }}>
                    <Field label="Comorbidities (comma-separated)" name="comorbidities" value={form.comorbidities} onChange={handleFormChange} placeholder="e.g. Diabetes, Hypertension" />
                  </div>
                </div>
              </div>

              {/* Vitals */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#0ECBBD", marginBottom: 12 }}>Vitals</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <Field label="Blood Pressure" name="bloodPressure" value={form.bloodPressure} onChange={handleFormChange} placeholder="120/80" required />
                  <Field label="Heart Rate (bpm)" name="heartRate" value={form.heartRate} onChange={handleFormChange} type="number" placeholder="72" min={20} max={250} required />
                  <Field label="SpO₂ (%)" name="oxygenSaturation" value={form.oxygenSaturation} onChange={handleFormChange} type="number" placeholder="98" min={50} max={100} required />
                  <Field label="Temperature (°C)" name="temperature" value={form.temperature} onChange={handleFormChange} type="number" placeholder="36.8" min={30} max={45} step={0.1} required />
                  <div style={{ gridColumn: "1 / -1" }}>
                    <Field label="Pain Level (0–10)" name="painLevel" value={form.painLevel} onChange={handleFormChange} type="number" placeholder="5" min={0} max={10} required />
                    {form.painLevel && (
                      <div style={{ marginTop: 6 }}>
                        <Sparkbar value={Number(form.painLevel)} />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {formError && (
                <div style={{ fontSize: 13, color: "#F4365A", background: "rgba(244,54,90,0.1)", border: "1px solid rgba(244,54,90,0.25)", borderRadius: 8, padding: "8px 12px" }}>
                  {formError}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowForm(false)} style={{ padding: "9px 20px", borderRadius: 20, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#6B8FAF", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                  Cancel
                </button>
                <button type="submit" style={{ padding: "9px 22px", borderRadius: 20, border: "none", background: "linear-gradient(135deg, #0ECBBD 0%, #0ABFB2 100%)", color: "#08131F", fontSize: 13, fontWeight: 700, cursor: "pointer", letterSpacing: "-0.01em" }}>
                  Add to Queue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Top bar */}
      <header style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", background: "rgba(14,32,52,0.9)", backdropFilter: "blur(8px)", padding: "0 28px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg, #0ECBBD 0%, #0A8F85 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>✚</div>
          <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.01em" }}>SurgAI</span>
          <span style={{ fontSize: 12, color: "#6B8FAF", borderLeft: "1px solid rgba(255,255,255,0.1)", paddingLeft: 12, marginLeft: 4 }}>Surgical Priority Dashboard</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontSize: 12, color: "#6B8FAF", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: results.length > 0 ? "#0ECBBD" : "#6B8FAF", display: "inline-block" }} />
            {results.length > 0 ? `${results.length} assessed` : `${patients.length} queued`}
          </div>
          <button
            onClick={() => setShowForm(true)}
            style={{ padding: "7px 16px", borderRadius: 20, border: "1px solid rgba(14,203,189,0.4)", background: "rgba(14,203,189,0.08)", color: "#0ECBBD", fontWeight: 600, fontSize: 13, cursor: "pointer", letterSpacing: "-0.01em" }}
          >
            + Add Patient
          </button>
          <button
            onClick={runTriage}
            disabled={loading || patients.length === 0}
            style={{ padding: "7px 18px", borderRadius: 20, border: "none", background: loading ? "rgba(14,203,189,0.3)" : "linear-gradient(135deg, #0ECBBD 0%, #0ABFB2 100%)", color: loading ? "#7ADBD6" : "#08131F", fontWeight: 700, fontSize: 13, cursor: loading ? "not-allowed" : "pointer", letterSpacing: "-0.01em", display: "flex", alignItems: "center", gap: 6 }}
          >
            {loading ? (
              <><span style={{ display: "inline-block", width: 12, height: 12, border: "2px solid rgba(14,203,189,0.4)", borderTopColor: "#0ECBBD", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />Assessing…</>
            ) : "Run AI Triage"}
          </button>
        </div>
      </header>

      {/* KPI strip */}
      <div style={{ display: "flex", gap: 1, borderBottom: "1px solid rgba(255,255,255,0.07)", background: "#0E2034" }}>
        {[
          { label: "Total Patients", value: patients.length, color: "#E8EFF7" },
          { label: "Critical", value: results.length ? critCount : "—", color: "#F4365A" },
          { label: "High Priority", value: results.length ? highCount : "—", color: "#F4A535" },
          { label: "Avg Wait", value: avgWait + "d", color: "#0ECBBD" },
          { label: "AI Status", value: loading ? "Running" : results.length ? "Complete" : "Ready", color: loading ? "#F4A535" : results.length ? "#0ECBBD" : "#6B8FAF" },
        ].map((kpi) => (
          <div key={kpi.label} style={{ flex: 1, padding: "14px 20px", borderRight: "1px solid rgba(255,255,255,0.05)" }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.09em", textTransform: "uppercase", color: "#6B8FAF", marginBottom: 5 }}>{kpi.label}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: kpi.color, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {error && (
        <div style={{ margin: "12px 24px", padding: "10px 16px", background: "rgba(244,54,90,0.1)", border: "1px solid rgba(244,54,90,0.3)", borderRadius: 8, fontSize: 13, color: "#F4365A" }}>
          {error}
        </div>
      )}

      {/* Main layout */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden", height: "calc(100vh - 56px - 61px)" }}>

        {/* Patient list */}
        <div style={{ width: 420, borderRight: "1px solid rgba(255,255,255,0.07)", overflowY: "auto", flexShrink: 0 }}>
          <div style={{ padding: "14px 20px 10px", fontSize: 11, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase", color: "#6B8FAF", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between" }}>
            <span>{results.length ? "Priority Order" : "Patient Queue"}</span>
            <span>{results.length || patients.length} patients</span>
          </div>

          {/* Pre-triage queue */}
          {results.length === 0 && patients.map((p, i) => (
            <div key={p.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "12px 18px", display: "flex", alignItems: "center", gap: 12, opacity: loading ? 0.5 : 1, transition: "opacity 0.3s" }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(14,203,189,0.1)", border: "1px solid rgba(14,203,189,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#0ECBBD", flexShrink: 0 }}>
                {initials(p.name)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: "#E8EFF7", marginBottom: 1 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: "#6B8FAF", marginBottom: 3 }}>{p.age}y · {p.diagnosis}</div>
                <div style={{ fontSize: 11, color: "#4B7FCC", display: "flex", gap: 10, fontVariantNumeric: "tabular-nums" }}>
                  <span>HR {p.heartRate}</span>
                  <span>SpO₂ {p.oxygenSaturation}%</span>
                  <span>Wait {p.waitingDays}d</span>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                <span style={{ fontSize: 11, color: "#6B8FAF", background: "rgba(255,255,255,0.04)", borderRadius: 6, padding: "2px 8px" }}>#{i + 1}</span>
                <button
                  onClick={() => removePatient(p.id)}
                  title="Remove patient"
                  style={{ fontSize: 11, color: "#F4365A", background: "rgba(244,54,90,0.08)", border: "1px solid rgba(244,54,90,0.2)", borderRadius: 6, padding: "2px 8px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}

          {/* Post-triage ranked list */}
          {results.map((r, idx) => {
            const meta = LEVEL_META[r.priorityLevel] ?? LEVEL_META.LOW;
            const isActive = selected?.patientId === r.patientId;
            return (
              <button
                key={r.patientId}
                onClick={() => selectResult(r)}
                style={{ width: "100%", textAlign: "left", background: isActive ? "rgba(14,203,189,0.06)" : "transparent", border: "none", borderBottom: "1px solid rgba(255,255,255,0.05)", borderLeft: `3px solid ${isActive ? meta.border : "transparent"}`, padding: "14px 18px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer", transition: "background 0.15s, border-color 0.15s" }}
                onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
                onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div style={{ width: 28, height: 28, borderRadius: 8, background: meta.badge, border: `1px solid ${meta.border}44`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: meta.border, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                  {idx + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: "#E8EFF7", marginBottom: 2 }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: "#6B8FAF", marginBottom: 5 }}>{patientMap[r.patientId]?.diagnosis}</div>
                  <Sparkbar value={r.priorityScore} />
                </div>
                <div style={{ flexShrink: 0, textAlign: "right" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: meta.border, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{r.priorityScore.toFixed(1)}</div>
                  <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", color: meta.border, textTransform: "uppercase", opacity: 0.8 }}>{r.priorityLevel}</div>
                </div>
              </button>
            );
          })}

          {patients.length === 0 && (
            <div style={{ padding: 32, textAlign: "center", color: "#6B8FAF", fontSize: 13 }}>
              <div style={{ fontSize: 32, opacity: 0.3, marginBottom: 8 }}>+</div>
              No patients in queue. Click <strong style={{ color: "#0ECBBD" }}>+ Add Patient</strong> to begin.
            </div>
          )}
        </div>

        {/* Detail panel */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 28px" }}>
          {!selected && !loading && (
            <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#6B8FAF", gap: 12 }}>
              <div style={{ fontSize: 40, opacity: 0.3 }}>✚</div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{results.length ? "Select a patient to view assessment" : "Run AI Triage to begin"}</div>
              <div style={{ fontSize: 13, opacity: 0.6 }}>
                {results.length ? "Click any row on the left" : "Claude will assess all patients and rank by surgical urgency"}
              </div>
              {!results.length && patients.length > 0 && (
                <button
                  onClick={() => setShowForm(true)}
                  style={{ marginTop: 8, padding: "8px 20px", borderRadius: 20, border: "1px solid rgba(14,203,189,0.3)", background: "rgba(14,203,189,0.06)", color: "#0ECBBD", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                >
                  + Add another patient
                </button>
              )}
            </div>
          )}

          {loading && (
            <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, color: "#6B8FAF" }}>
              <div style={{ width: 48, height: 48, border: "3px solid rgba(14,203,189,0.15)", borderTopColor: "#0ECBBD", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
              <div style={{ fontSize: 14, color: "#0ECBBD", fontWeight: 600 }}>Claude is assessing patients…</div>
              <div style={{ fontSize: 12, opacity: 0.5 }}>Evaluating vitals, diagnoses, and comorbidities</div>
            </div>
          )}

          {selected && selectedPatient && (
            <div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 16, marginBottom: 24 }}>
                <div style={{ width: 52, height: 52, borderRadius: 14, background: LEVEL_META[selected.priorityLevel]?.badge, border: `2px solid ${LEVEL_META[selected.priorityLevel]?.border}44`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 800, color: LEVEL_META[selected.priorityLevel]?.border, flexShrink: 0 }}>
                  {initials(selected.name)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#E8EFF7", letterSpacing: "-0.02em" }}>{selected.name}</h2>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", padding: "3px 10px", borderRadius: 20, background: LEVEL_META[selected.priorityLevel]?.badge, color: LEVEL_META[selected.priorityLevel]?.border, border: `1px solid ${LEVEL_META[selected.priorityLevel]?.border}44` }}>
                      {selected.priorityLevel}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "#6B8FAF" }}>
                    {selected.patientId} · {selectedPatient.age} years old · {selectedPatient.waitingDays} days waiting
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 36, fontWeight: 900, color: LEVEL_META[selected.priorityLevel]?.border, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em", lineHeight: 1, textShadow: LEVEL_META[selected.priorityLevel]?.glow }}>
                    {selected.priorityScore.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 11, color: "#6B8FAF", marginTop: 2 }}>Priority Score</div>
                </div>
              </div>

              <div style={{ background: "#0E2034", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, padding: "16px 18px", marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B8FAF", marginBottom: 8 }}>Diagnosis</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: "#E8EFF7", marginBottom: 8 }}>{selectedPatient.diagnosis}</div>
                {selectedPatient.comorbidities.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {selectedPatient.comorbidities.map((c) => (
                      <span key={c} style={{ fontSize: 11, padding: "3px 10px", borderRadius: 20, background: "rgba(244,165,53,0.1)", border: "1px solid rgba(244,165,53,0.25)", color: "#F4A535" }}>{c}</span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B8FAF", marginBottom: 8 }}>Vitals</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <VitalChip label="Heart Rate" value={selectedPatient.heartRate} unit="bpm" alert={selectedPatient.heartRate > 110 || selectedPatient.heartRate < 50} />
                  <VitalChip label="SpO₂" value={selectedPatient.oxygenSaturation} unit="%" alert={selectedPatient.oxygenSaturation < 93} />
                  <VitalChip label="BP" value={selectedPatient.bloodPressure} unit="mmHg" />
                  <VitalChip label="Temp" value={selectedPatient.temperature} unit="°C" alert={selectedPatient.temperature > 38.5} />
                  <VitalChip label="Pain" value={`${selectedPatient.painLevel}/10`} alert={selectedPatient.painLevel >= 8} />
                </div>
              </div>

              <div style={{ background: "#0E2034", border: "1px solid rgba(14,203,189,0.2)", borderRadius: 12, padding: "16px 18px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <div style={{ width: 20, height: 20, borderRadius: 6, background: "rgba(14,203,189,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>✦</div>
                  <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#0ECBBD" }}>Claude Assessment</div>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.7, color: "#B8CDE0", whiteSpace: "pre-wrap" }}>{selected.assessment}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
        input[type=number]::-webkit-inner-spin-button { opacity: 0.4; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
      `}</style>
    </div>
  );
}
