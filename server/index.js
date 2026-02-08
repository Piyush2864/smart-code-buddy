import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Tesseract from 'tesseract.js';
import { ESLint } from 'eslint';
import crypto from 'crypto';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize Gemini API client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY, { apiVersion: 'v1' });

// Initialize ESLint for static code analysis
const eslint = new ESLint();

// In-memory cache for Gemini and ESLint results
const cache = {};

/**
 * Runs ESLint on provided code safely.
 * Returns a simplified list of errors and warnings.
 */
async function runEslint(code) {
  try {
    const results = await eslint.lintText(code);
    const formattedResults = results.flatMap(result =>
      result.messages.map(message => ({
        ruleId: message.ruleId,
        severity: message.severity === 2 ? 'error' : 'warning',
        message: message.message,
        line: message.line,
        column: message.column,
      }))
    );
    return formattedResults;
  } catch (error) {
    console.error('ESLint failed:', error);
    return []; // Fail silently
  }
}

/**
 * Main API endpoint to analyze, explain, and fix code using Gemini + ESLint
 */
app.post('/analyze-code', async (req, res) => {
  const { code, image, language } = req.body;

  let extractedCode = code;

   // Generate hash for caching based on code + language
  const codeHash = crypto.createHash('md5').update(extractedCode + language).digest('hex');

   // Return cached response if available
  if (cache[codeHash]) {
    console.log('Returning cached response for hash:', codeHash);
    return res.json(cache[codeHash]);
  }

  /**
   * NOTE:
   * OCR is handled client-side for this MVP.
   * This block exists to support future backend OCR using Tesseract.
   */
  if (image) {
    console.log('Image received, but OCR is expected client-side for this MVP.');
  }

  if (!extractedCode) {
    return res.status(400).json({ error: 'No code provided for analysis.' });
  }

  try {
    // Use fast Gemini model for low-latency responses
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const languageInstruction = language === 'hinglish' ? 'Explain in Hinglish.' : 'Explain in English.';

    // Structured prompt to ensure consistent JSON output
    const prompt = `You are a senior full-stack engineer and AI product builder. Your goal is to help beginner developers understand, fix, and test code. ${languageInstruction} Explain in very simple language. Assume the user is a beginner. First explain what the code does. Then list bugs/issues. Then step-by-step fixes. Then show a minimal diff/patch. Then generate 1-3 meaningful Jest unit tests for the provided code. Additionally, generate a 'package.json' test script snippet and a simple GitHub Actions CI YAML snippet to run these Jest tests. Do not hallucinate libraries or APIs that are not standard or commonly used. Focus on practical, existing solutions.

Code to analyze:
\`\`\`
${extractedCode}
\`\`\`

Provide the response in a strict JSON format. Ensure all fields are present, even if empty arrays or strings. If no bugs are found, the 'bugs' array should be empty. If no patch is needed, 'patch' should be an empty string. If no unit test is applicable or possible, 'unitTests' should be an empty array, 'packageJsonScript' and 'ciSnippet' should be empty strings.
{
  "explanation": "",
  "bugs": [],
  "steps": [],
  "patch": "",
  "unitTests": [],
  "packageJsonScript": "",
  "ciSnippet": ""
}`;

    let geminiOutput = {};
    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      if (!text.startsWith('{') || !text.endsWith('}')) {
        console.error('Gemini response is not a valid JSON string:', text);
        const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch && jsonMatch[1]) {
          try {
            geminiOutput = JSON.parse(jsonMatch[1]);
          } catch (innerJsonError) {
            console.error('Could not parse JSON from matched block:', jsonMatch[1]);
            geminiOutput = {};
          }
        } else {
          geminiOutput = {};
        }
      }

      // Attempt to parse Gemini response as JSON
      try {
        geminiOutput = JSON.parse(text);
      } catch (parseError) {
        console.error('Failed to parse Gemini response as JSON:', text);
        geminiOutput = {};
      }
    } catch (error) {
      console.error('Gemini API Error:', error);
    }

    // Run ESLint static analysis
    const staticAnalysisResults = await runEslint(extractedCode);

    // Combine Gemini response with ESLint results
    const finalResponse = {
      ...geminiOutput,
      staticAnalysis: staticAnalysisResults,
    };

    // Cache the response
    cache[codeHash] = finalResponse;

    res.json(finalResponse);
  } catch (error) {
    console.error('Server error during code analysis:', error);
    res.status(500).json({ error: 'Failed to analyze code.' });
  }
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});