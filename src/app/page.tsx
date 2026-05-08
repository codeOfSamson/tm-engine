"use client";
import { useState } from "react";
import type { TmMatch, Job, GlossaryTerm } from "@/types";

// ─── Colour tokens (industrial/utilitarian aesthetic) ──────────────────────────
const C = {
  bg: "#0f1117",
  surface: "#171b24",
  border: "#272d3a",
  accent: "#3b82f6",
  muted: "#6b7280",
  text: "#e2e8f0",
  subtext: "#94a3b8",
  success: "#10b981",
  warn: "#f59e0b",
  danger: "#ef4444",
};

export default function Home() {
  const [tab, setTab] = useState<"search" | "upload" | "glossary">("search");

  return (
    <div
      style={{
        background: C.bg,
        minHeight: "100vh",
        color: C.text,
        fontFamily: "'IBM Plex Mono', monospace",
      }}
    >
      <link
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"
        rel="stylesheet"
      />

      {/* Header */}
      <header
        style={{ borderBottom: `1px solid ${C.border}`, padding: "0 2rem" }}
      >
        <div
          style={{
            maxWidth: 960,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: "2rem",
            height: 56,
          }}
        >
          <span
            style={{
              fontFamily: "'IBM Plex Sans', sans-serif",
              fontWeight: 600,
              fontSize: 15,
              letterSpacing: "-0.01em",
            }}
          >
            TM Engine
          </span>
          <span style={{ color: C.muted, fontSize: 12 }}>
            translation memory &amp; glossary
          </span>
          <nav style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
            {(["search", "upload", "glossary"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  background: tab === t ? C.surface : "transparent",
                  border: `1px solid ${tab === t ? C.border : "transparent"}`,
                  color: tab === t ? C.text : C.muted,
                  padding: "6px 14px",
                  borderRadius: 6,
                  fontSize: 13,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {t}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "2rem" }}>
        {tab === "search" && <SearchPanel />}
        {tab === "upload" && <UploadPanel />}
        {tab === "glossary" && <GlossaryPanel />}
      </main>
    </div>
  );
}

// ─── Search panel ──────────────────────────────────────────────────────────────
function SearchPanel() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/tm/search?q=${encodeURIComponent(query)}&sourceLocale=en&targetLocale=es`,
      );
      console.log("res", res);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setResults(json.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h2
        style={{
          fontFamily: "'IBM Plex Sans', sans-serif",
          fontWeight: 600,
          fontSize: 18,
          marginBottom: 24,
        }}
      >
        Search translation memory
      </h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Type a source string to find similar translations..."
          style={{
            flex: 1,
            background: "#171b24",
            border: `1px solid #272d3a`,
            color: "#e2e8f0",
            padding: "10px 14px",
            borderRadius: 8,
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 13,
            outline: "none",
          }}
        />
        <button
          onClick={search}
          disabled={loading}
          style={{
            background: "#3b82f6",
            border: "none",
            color: "#fff",
            padding: "10px 20px",
            borderRadius: 8,
            fontSize: 13,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.7 : 1,
            fontFamily: "inherit",
          }}
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>

      {error && (
        <div style={{ color: "#ef4444", fontSize: 13, marginBottom: 16 }}>
          {error}
        </div>
      )}

      {results.length === 0 && !loading && query && (
        <div style={{ color: "#6b7280", fontSize: 13 }}>
          No matches found above 30% similarity.
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {results.map((match) => (
          <MatchCard key={match.segment.id} match={match} />
        ))}
      </div>
    </div>
  );
}

function MatchCard({ match }: { match: TmMatch }) {
  const pct = Math.round(match.similarity * 100);
  const scoreColor = pct >= 80 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#6b7280";

  return (
    <div
      style={{
        background: "#171b24",
        border: "1px solid #272d3a",
        borderRadius: 8,
        padding: "14px 16px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: 13, color: "#e2e8f0" }}>
          {match.segment.sourceText}
        </div>
        <span
          style={{
            background: scoreColor + "22",
            color: scoreColor,
            padding: "2px 10px",
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 500,
            whiteSpace: "nowrap",
            marginLeft: 12,
          }}
        >
          {pct}% match
        </span>
      </div>
      {match.segment.targetText && (
        <div style={{ fontSize: 13, color: "#94a3b8", fontStyle: "italic" }}>
          → {match.segment.targetText}
        </div>
      )}
      {match.glossaryFlags.length > 0 && (
        <div
          style={{ marginTop: 8, display: "flex", gap: 4, flexWrap: "wrap" }}
        >
          {match.glossaryFlags.map((flag) => (
            <span
              key={flag}
              style={{
                background: "#f59e0b22",
                color: "#f59e0b",
                padding: "2px 8px",
                borderRadius: 4,
                fontSize: 11,
              }}
            >
              ⚑ {flag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Upload panel ──────────────────────────────────────────────────────────────
function UploadPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("sourceLocale", "en");
      form.append("targetLocale", "es");

      const res = await fetch("/api/jobs", { method: "POST", body: form });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);

      // Start polling for job status
      pollJob(json.data.jobId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      setLoading(false);
    }
  }

  async function pollJob(jobId: string) {
    const poll = setInterval(async () => {
      const res = await fetch(`/api/jobs/${jobId}`);
      const json = await res.json();
      if (!json.ok) return;

      setJob(json.data);

      if (json.data.status === "complete" || json.data.status === "failed") {
        clearInterval(poll);
        setLoading(false);
      }
    }, 1000); // poll every second
  }

  const progress =
    job && job.totalSegments > 0
      ? Math.round((job.processedSegments / job.totalSegments) * 100)
      : null;

  return (
    <div>
      <h2
        style={{
          fontFamily: "'IBM Plex Sans', sans-serif",
          fontWeight: 600,
          fontSize: 18,
          marginBottom: 24,
        }}
      >
        Import translation file
      </h2>
      <div
        style={{
          border: "2px dashed #272d3a",
          borderRadius: 12,
          padding: "40px",
          textAlign: "center",
          marginBottom: 24,
        }}
      >
        <input
          type="file"
          accept=".json,.po"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          style={{ display: "none" }}
          id="file-input"
        />
        <label htmlFor="file-input" style={{ cursor: "pointer" }}>
          <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 8 }}>
            {file ? file.name : "Choose a .json or .po file"}
          </div>
          <div
            style={{
              display: "inline-block",
              background: "#171b24",
              border: "1px solid #272d3a",
              color: "#94a3b8",
              padding: "8px 16px",
              borderRadius: 6,
              fontSize: 13,
            }}
          >
            Browse
          </div>
        </label>
      </div>

      <button
        onClick={upload}
        disabled={!file || loading}
        style={{
          background: file && !loading ? "#3b82f6" : "#272d3a",
          border: "none",
          color: file && !loading ? "#fff" : "#6b7280",
          padding: "10px 20px",
          borderRadius: 8,
          fontSize: 13,
          cursor: file && !loading ? "pointer" : "not-allowed",
          fontFamily: "inherit",
        }}
      >
        {loading ? "Processing..." : "Import file"}
      </button>

      {error && (
        <div style={{ color: "#ef4444", fontSize: 13, marginTop: 16 }}>
          {error}
        </div>
      )}

      {job && (
        <div
          style={{
            background: "#171b24",
            border: "1px solid #272d3a",
            borderRadius: 8,
            padding: 16,
            marginTop: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 13,
              marginBottom: 8,
            }}
          >
            <span style={{ color: "#94a3b8" }}>{job.filename}</span>
            <StatusBadge status={job.status} />
          </div>
          {progress !== null && (
            <div>
              <div
                style={{
                  background: "#272d3a",
                  borderRadius: 4,
                  height: 4,
                  marginBottom: 4,
                }}
              >
                <div
                  style={{
                    background: "#3b82f6",
                    width: `${progress}%`,
                    height: "100%",
                    borderRadius: 4,
                    transition: "width 0.5s",
                  }}
                />
              </div>
              <div style={{ fontSize: 12, color: "#6b7280" }}>
                {job.processedSegments} / {job.totalSegments} segments
              </div>
            </div>
          )}
          {job.errorMessage && (
            <div style={{ color: "#ef4444", fontSize: 12, marginTop: 8 }}>
              {job.errorMessage}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: Job["status"] }) {
  const config = {
    pending: { color: "#6b7280", label: "pending" },
    processing: { color: "#3b82f6", label: "processing" },
    complete: { color: "#10b981", label: "complete" },
    failed: { color: "#ef4444", label: "failed" },
  }[status];

  return (
    <span
      style={{
        background: config.color + "22",
        color: config.color,
        padding: "2px 10px",
        borderRadius: 20,
        fontSize: 12,
      }}
    >
      {config.label}
    </span>
  );
}

// ─── Glossary panel ────────────────────────────────────────────────────────────
function GlossaryPanel() {
  const [terms, setTerms] = useState<GlossaryTerm[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [sourceTerm, setSource] = useState("");
  const [targetTerm, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadTerms() {
    const res = await fetch("/api/glossary?sourceLocale=en&targetLocale=es");
    const json = await res.json();
    if (json.ok) {
      setTerms(json.data.items);
      setLoaded(true);
    }
  }

  async function addTerm() {
    if (!sourceTerm.trim() || !targetTerm.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/glossary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceTerm,
          targetTerm,
          sourceLocale: "en",
          targetLocale: "es",
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      setSource("");
      setTarget("");
      loadTerms();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save term");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <div>
        <h2
          style={{
            fontFamily: "'IBM Plex Sans', sans-serif",
            fontWeight: 600,
            fontSize: 18,
            marginBottom: 24,
          }}
        >
          Glossary
        </h2>
        <button
          onClick={loadTerms}
          style={{
            background: "#171b24",
            border: "1px solid #272d3a",
            color: "#94a3b8",
            padding: "10px 20px",
            borderRadius: 8,
            fontSize: 13,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Load terms
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2
        style={{
          fontFamily: "'IBM Plex Sans', sans-serif",
          fontWeight: 600,
          fontSize: 18,
          marginBottom: 24,
        }}
      >
        Glossary (EN → ES)
      </h2>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          value={sourceTerm}
          onChange={(e) => setSource(e.target.value)}
          placeholder="Source term (e.g. cloud)"
          style={{
            flex: 1,
            background: "#171b24",
            border: "1px solid #272d3a",
            color: "#e2e8f0",
            padding: "10px 14px",
            borderRadius: 8,
            fontFamily: "inherit",
            fontSize: 13,
            outline: "none",
          }}
        />
        <input
          value={targetTerm}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="Target term (e.g. nube)"
          style={{
            flex: 1,
            background: "#171b24",
            border: "1px solid #272d3a",
            color: "#e2e8f0",
            padding: "10px 14px",
            borderRadius: 8,
            fontFamily: "inherit",
            fontSize: 13,
            outline: "none",
          }}
        />
        <button
          onClick={addTerm}
          disabled={saving}
          style={{
            background: "#3b82f6",
            border: "none",
            color: "#fff",
            padding: "10px 20px",
            borderRadius: 8,
            fontSize: 13,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Add
        </button>
      </div>

      {error && (
        <div style={{ color: "#ef4444", fontSize: 13, marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div
        style={{
          border: "1px solid #272d3a",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr auto auto",
            background: "#171b24",
            padding: "10px 16px",
            fontSize: 12,
            color: "#6b7280",
            borderBottom: "1px solid #272d3a",
            gap: 8,
          }}
        >
          <span>SOURCE</span>
          <span>TARGET</span>
          <span>ADDED</span>
          <span></span>
        </div>
        {terms.length === 0 && (
          <div style={{ padding: "20px 16px", fontSize: 13, color: "#6b7280" }}>
            No terms yet.
          </div>
        )}
        {terms.map((term) => (
          <div
            key={term.id}
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr auto auto",
              padding: "10px 16px",
              fontSize: 13,
              borderBottom: "1px solid #272d3a22",
              alignItems: "center",
              gap: 8,
            }}
          >
            <span>{term.sourceTerm}</span>
            <span style={{ color: "#94a3b8" }}>{term.targetTerm}</span>
            <span style={{ color: "#6b7280", fontSize: 12 }}>
              {new Date(term.createdAt).toLocaleDateString()}
            </span>
            <button
              onClick={async () => {
                await fetch(`/api/glossary/${term.id}`, { method: "DELETE" });
                loadTerms();
              }}
              style={{
                background: "transparent",
                border: "1px solid #272d3a",
                color: "#6b7280",
                padding: "2px 8px",
                borderRadius: 4,
                fontSize: 11,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
