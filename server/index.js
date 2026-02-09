import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from "@google/genai";
import Tesseract from 'tesseract.js';
import { ESLint } from 'eslint';
import crypto from 'crypto';

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const genAI = new GoogleGenAI(process.env.GEMINI_API_KEY);
const eslint = new ESLint({});

const cache = {};

async function runEslint(code) {
  try {
    const results = await eslint?.lintText(code);
    const formattedResults = results?.flatMap(result =>
      result?.messages?.map(message => ({
        ruleId: message?.ruleId,
        severity: message?.severity === 2 ? 'error' : 'warning',
        message: message?.message,
        line: message?.line,
        column: message?.column,
      }))
    );
    return formattedResults;
  } catch (error) {
    return [];
  }
}

app.post('/analyze-code', async (req, res) => {
  const { code, image, language } = req.body;
  let extractedCode = code;

  const codeHash = crypto.createHash('md5').update(extractedCode + language).digest('hex');

  if (cache[codeHash]) {
    return res.json(cache[codeHash]);
  }

  if (image) {
    console.log('Image received, but OCR is expected client-side for this MVP.');
  }

  if (!extractedCode) {
    return res.status(400).json({ error: 'No code provided for analysis.' });
  }

  try {
    const languageInstruction = language === 'Explain in English.';
    const prompt = `
You are a senior full-stack engineer and AI product builder. Your goal is to help beginner developers understand, fix, and properly test code. ${languageInstruction}

Explain everything in very simple language. Assume the user is a complete beginner.

First, clearly explain what the code does and how it works.  
Then identify real bugs, issues, bad practices, edge cases, or missing validations, and explain why each one is a problem.  
Then provide clear, step-by-step solutions explaining what to change and why.

Next, generate a clean and minimal code diff/patch that fixes the issues (do not rewrite the entire file, only show necessary changes).

Then generate 1–5 high-quality, meaningful Jest unit tests that:
- Test real functionality
- Cover edge cases
- Use proper Jest syntax
- Do not assume fake libraries or APIs

After that, generate a clear and correct "package.json" test script snippet that is production-ready.

Finally, generate a **fully defined and accurate GitHub Actions CI YAML file** that:
- Runs on push and pull_request
- Uses a stable Node.js version (LTS / Node 18)
- Uses dependency caching
- Installs dependencies properly
- Runs tests using npm
- Follows real-world best practices
- Is ready to be copied into .github/workflows/test.yml

Do not hallucinate libraries, APIs, or tools. Use only commonly used, real-world solutions.

Return STRICT JSON only in the following format:

{
  "explanation": "",
  "bugs": [],
  "steps": [],
  "patch": "",
  "unitTests": [],
  "packageJsonScript": "",
  "ciSnippet": ""
}
`;

    let geminiOutput = {};

    try {
      async function callGemini(prompt, retries = 2) {
        try {
          const result = await genAI.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }],
              },
            ],
          });
          return result.text;
        } catch (err) {
          if (err?.status === 503 && retries > 0) {
            console.warn('Gemini overloaded, retrying...');
            await new Promise(r => setTimeout(r, 1500));
            return callGemini(prompt, retries - 1);
          }
          throw err;
        }
      }

      let text = "";
      text = await callGemini(prompt);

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
      } else {
        try {
          geminiOutput = JSON.parse(text);
        } catch (parseError) {
          console.error('Failed to parse Gemini response as JSON:', text);
          geminiOutput = {};
        }
      }
    } catch (error) {
      console.error('Gemini API Error:', error);
    }

    const staticAnalysisResults = await runEslint(extractedCode);

    const finalResponse = {
      ...geminiOutput,
      staticAnalysis: staticAnalysisResults,
    };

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