import { useState, useEffect, useRef } from 'react';
import './App.css';
import { createWorker } from 'tesseract.js';
import Editor from '@monaco-editor/react';
import ReactDiffViewer from 'react-diff-viewer';

function App() {
  
  const applyPatch = (originalCode, patch) => {
    
    return originalCode + '\n// --- Suggested Patch ---\n' + patch;
  };

  // Core application state
  const [codeInput, setCodeInput] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);

  // OCR-specific state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState('');



  // Refs used for copy-to-clipboard feedback
  const patchRef = useRef(null);
  const testRef = useRef(null);

  // Handle image upload and OCR

  const handleImageUpload = async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  setOcrLoading(true);
  setOcrError('');

  try {
    const worker = await createWorker('eng');

    const { data: { text } } = await worker.recognize(file);

    await worker.terminate();

    setCodeInput(text.trim());
  } catch (err) {
    console.error('OCR Error:', err);
    setOcrError('Failed to extract code from image');
  } finally {
    setOcrLoading(false);
  }
};

   /**
   * Sends code to backend for analysis via Gemini + ESLint
   */
  const handleAnalyzeCode = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) {
      setError('Please enter or extract code first.');
      return;
    }

    setLoading(true);
    setError('');
    setResults(null);

    try {
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/analyze-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput, image: imageFile ? imageFile.name : null })
      });

      if (!response.ok) throw new Error('Backend request failed.');
      const rawData = await response.json();
      const validatedData = validateAndRepairGeminiResponse(rawData);
      setResults(validatedData);
    } catch (err) {
      setError(err.message || 'Failed to analyze code. Please try again later.');
      console.error('API Error:', err);
    } finally {
      setLoading(false);
      setImageFile(null);
    }
  };

  /**
   * Copies provided text to clipboard and shows temporary feedback
   */
  const copyToClipboard = (text, ref) => {
    navigator.clipboard.writeText(text).then(() => {
      const originalText = ref.current.textContent;
      ref.current.textContent = 'Copied!';
      setTimeout(() => ref.current.textContent = originalText, 2000);
    });
  };

  /**
   * Validates and repairs Gemini response to prevent UI crashes
   * Ensures all expected fields are present with safe defaults
   */
  const validateAndRepairGeminiResponse = (data) => {
    const schema = {
      explanation: '',
      bugs: [],
      steps: [],
      patch: '',
      unitTests: [],
      packageJsonScript: '',
      ciSnippet: '',
      staticAnalysis: []
    };

    let repairedData = { ...data };

    // Check for missing top-level keys and add them with default values
    for (const key in schema) {
      if (repairedData[key] === undefined || repairedData[key] === null) {
        repairedData[key] = schema[key];
      }
    }

    // Ensure 'bugs' and 'steps' are arrays
    if (!Array.isArray(repairedData.bugs)) {
      repairedData.bugs = [];
    }
    if (!Array.isArray(repairedData.steps)) {
      repairedData.steps = [];
    }

    // Basic type checking for other fields
    if (typeof repairedData.explanation !== 'string') {
      repairedData.explanation = String(repairedData.explanation || '');
    }
    if (typeof repairedData.patch !== 'string') {
      repairedData.patch = String(repairedData.patch || '');
    }
    if (!Array.isArray(repairedData.unitTests)) {
      repairedData.unitTests = [];
    }
    if (typeof repairedData.packageJsonScript !== 'string') {
      repairedData.packageJsonScript = String(repairedData.packageJsonScript || '');
    }
    if (typeof repairedData.ciSnippet !== 'string') {
      repairedData.ciSnippet = String(repairedData.ciSnippet || '');
    }
    if (!Array.isArray(repairedData.staticAnalysis)) {
      repairedData.staticAnalysis = [];
    }

    return repairedData;
  };

  return (
  <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 text-gray-100 p-8">
    <div className="max-w-6xl mx-auto space-y-8">

      {/* Header */}
      <header className="space-y-1">
        <h1 className="text-4xl font-bold tracking-tight">
          Smart Code Buddy 🤖
        </h1>
        <p className="text-gray-400">
          Analyze code from screenshots • Fix bugs • Generate tests • CI
        </p>
      </header>

      {/* Errors */}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
          {error}
        </div>
      )}
      {ocrError && (
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-orange-400">
          {ocrError}
        </div>
      )}

      {/* Upload + Action */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Upload */}
        <div className="col-span-2 bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-3">
          <h2 className="text-lg font-semibold">📷 Upload Screenshot</h2>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="block w-full text-sm text-gray-300
              file:mr-4 file:rounded-lg file:border-0
              file:bg-blue-600 file:px-4 file:py-2
              file:text-white hover:file:bg-blue-500"
          />
          {ocrLoading && (
            <p className="text-sm text-gray-400">Extracting code…</p>
          )}
        </div>

        {/* Analyze */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center">
          <button
            onClick={handleAnalyzeCode}
            disabled={loading || ocrLoading}
            className="w-full rounded-xl bg-blue-600 py-4 text-lg font-semibold
              hover:bg-blue-500 transition disabled:opacity-50"
          >
            {loading ? 'Analyzing…' : 'Analyze Code'}
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <h2 className="text-lg font-semibold mb-3">🧠 Code Editor</h2>
        <Editor
          height="350px"
          language="javascript"
          theme="vs-dark"
          value={codeInput}
          onChange={(v) => setCodeInput(v ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            scrollBeyondLastLine: false,
            automaticLayout: true,
          }}
        />
      </div>

      {/* RESULTS */}
      {results && (
        <div className="space-y-6">

          {/* Explanation */}
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-2">📘 Explanation</h3>
            <p className="text-gray-300 leading-relaxed">
              {results.explanation}
            </p>
          </section>

          {/* Bugs */}
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-3">🐞 Bugs & Warnings</h3>
            {results.bugs.length ? (
              <ul className="list-disc pl-5 space-y-1 text-gray-300">
                {results.bugs.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            ) : (
              <p className="text-green-400">✅ No issues found</p>
            )}
          </section>

          {/* Steps */}
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <h3 className="text-lg font-semibold mb-3">🛠 Fix Steps</h3>
            <ol className="list-decimal pl-5 space-y-1 text-gray-300">
              {results.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </section>

          {/* Patch */}
          {results.patch && (
            <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-semibold">🧩 Suggested Patch</h3>
              <ReactDiffViewer
                oldValue={codeInput}
                newValue={applyPatch(codeInput, results.patch)}
                splitView
                useDarkTheme
              />
            </section>
          )}

          {/* Unit Tests */}
          {results.unitTests?.length > 0 && (
            <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-3">🧪 Unit Tests</h3>
              {results.unitTests.map((t, i) => (
                <pre key={i}
                  className="bg-black/40 rounded-xl p-4 mb-3 text-green-400 overflow-x-auto">
                  {t}
                </pre>
              ))}
            </section>
          )}

          {/* package.json */}
          {results.packageJsonScript && (
            <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-3">📦 package.json</h3>
              <pre className="bg-black/40 rounded-xl p-4 text-yellow-300 overflow-x-auto">
                {results.packageJsonScript}
              </pre>
            </section>
          )}

          {/* CI */}
          {results.ciSnippet && (
            <section className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-3">🚀 GitHub Actions CI</h3>
              <pre className="bg-black/40 rounded-xl p-4 text-cyan-300 overflow-x-auto">
                {results.ciSnippet}
              </pre>
            </section>
          )}

        </div>
      )}

    </div>
  </div>
)

}

export default App;