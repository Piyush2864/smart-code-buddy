# Smart Code Buddy — Multimodal Code Explainer & Fixer

## Problem Statement
Beginner developers often struggle to understand complex code, identify bugs, and write effective tests. Existing tools are often too technical or lack comprehensive, beginner-friendly explanations and fixes.

## Solution Explanation
Smart Code Buddy is an intuitive web application that simplifies code comprehension and debugging for beginners. It offers a unique multimodal input approach, allowing users to paste code directly or upload screenshots. Leveraging the power of Gemini-3's multimodal reasoning, it provides clear explanations, pinpoints issues, offers step-by-step fixes, generates ready-to-use patches, creates unit tests, and provides static analysis results.

## Tech Stack
**Frontend:**
*   React (Vite)
*   Tailwind CSS
*   Tesseract.js (for client-side OCR)

**Backend:**
*   Node.js + Express
*   Google Gemini API

## How Multimodal Input Works
Users can provide code either by pasting text into a textarea or by uploading an image (screenshot) of their code. If an image is uploaded, Tesseract.js performs Optical Character Recognition (OCR) directly in the browser to extract the text, which then populates the editable textarea. This allows users to quickly get code from various sources into the analysis tool.

## Gemini-3 Usage Explanation
The core intelligence of Smart Code Buddy comes from the Gemini API. The application sends the user's code (either pasted or OCR-extracted) to a Node.js backend. The backend then crafts a detailed prompt for Gemini, requesting a beginner-friendly explanation, bug detection, step-by-step fixes, a code patch (diff), 1-3 meaningful Jest unit tests, a `package.json` test script snippet, and a GitHub Actions CI YAML snippet. The prompt is carefully engineered to ensure Gemini provides structured JSON output and adheres to beginner-friendly language, with an option for Hinglish or English explanations.

## Local Setup Steps

### Prerequisites
*   Node.js (LTS version recommended)
*   npm or Yarn
*   Google Cloud Project with Gemini API enabled (obtain your `GEMINI_API_KEY`)

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd smart-code-buddy
```

### 2. Frontend Setup (`client/`)
1.  Navigate to the `client` directory:
    ```bash
    cd client
    ```
2.  Install dependencies:
    ```bash
    npm install
    # or yarn install
    ```
3.  Create a `.env` file in the `client` directory and add your backend API URL. If running locally, this will be:
    ```
    VITE_BACKEND_URL=http://localhost:3001
    ```
4.  Start the development server:
    ```bash
    npm run dev
    # or yarn dev
    ```

### 3. Backend Setup (`server/`)
1.  Navigate to the `server` directory:
    ```bash
    cd server
    ```
2.  Install dependencies:
    ```bash
    npm install
    # or yarn install
    ```
3.  Create a `.env` file in the `server` directory and add your Gemini API Key:
    ```
    GEMINI_API_KEY=YOUR_GEMINI_API_KEY
    ```
4.  ESLint Configuration:
    The ESLint configuration is located in `.eslintrc.cjs`.
5.  Start the development server:
    ```bash
    npm start
    # or yarn start
    ```

## Advanced Safe Engineering Features

### Server-side ESLint Static Analysis
Integrated ESLint into the backend to perform static code analysis on the user-provided code. This provides immediate feedback on potential issues, code style violations, and best practice recommendations, enhancing code quality and maintainability.

### In-Memory Caching
Implemented an in-memory cache for Gemini and ESLint results. This optimizes performance and reduces API costs by storing and serving previous analysis results for identical code submissions.

### Enhanced Unit Test and CI Generation
Expanded the Gemini prompt to generate more comprehensive output, including:
*   1-5 meaningful Jest unit tests.
*   A `package.json` test script snippet.
*   A simple GitHub Actions CI YAML snippet to automate testing.

## Deployment Steps

### Frontend Deployment (Vercel)
1.  Ensure your project is connected to a Git repository (e.g., GitHub).
2.  Install the Vercel CLI (if not already installed):
    ```bash
    npm install -g vercel
    ```
3.  Navigate to the `client` directory and deploy:
    ```bash
    cd client
    vercel
    ```
    Follow the prompts to link your project and deploy. Remember to set `VITE_BACKEND_URL` as an environment variable in Vercel to point to your deployed backend URL.

### Backend Deployment (Vercel Serverless Function)
1.  Ensure your project is connected to a Git repository.
2.  The `server` directory can be deployed as a serverless function directly with Vercel. Vercel automatically detects Node.js projects.
3.  Set `GEMINI_API_KEY` as an environment variable in Vercel for the backend project.
