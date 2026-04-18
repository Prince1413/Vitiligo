/* gemini.js — Shared Gemini API client for VitaCare AI */
/* Uses: gemini-2.0-flash for text, gemini-1.5-flash for vision */

const GEMINI_API_KEY   = 'AIzaSyB7MnnKt5HeSbaD-oZBGjagFZOorywFfbQ';
const GEMINI_TEXT_URL  = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;
const GEMINI_VISION_URL= `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

const GeminiAI = {

  /* ── Text generation ───────────────────────────────── */
  async generate(prompt, { temperature = 0.7, maxTokens = 512 } = {}) {
    const res = await fetch(GEMINI_TEXT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
          { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
        ]
      })
    });
    if (!res.ok) throw new Error(`Gemini API error ${res.status}`);
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  },

  /* ── Vision (image + text) ─────────────────────────── */
  async vision(base64Image, mimeType = 'image/jpeg', prompt) {
    const res = await fetch(GEMINI_VISION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: mimeType, data: base64Image } },
            { text: prompt }
          ]
        }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 512 }
      })
    });
    if (!res.ok) throw new Error(`Gemini Vision error ${res.status}`);
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  },

  /* ── Journal NLP Analysis ───────────────────────────── */
  async analyseJournalEntry(text, mood) {
    const prompt = `You are VitaCare AI's compassionate mental-health NLP engine. Analyse this vitiligo patient's journal entry and return a JSON object ONLY — no markdown, no explanation, just raw JSON.

Journal entry:
---
${text.slice(0, 1500)}
---
Selected mood: ${mood || 'not selected'}

Return EXACTLY this JSON structure:
{
  "sentiment": "positive" | "neutral" | "negative" | "mixed",
  "sentimentScore": <integer 0-100, 100 = most positive>,
  "wellbeingScore": <integer 0-100>,
  "emotions": ["<emotion1>", "<emotion2>"],
  "keyThemes": ["<theme1>", "<theme2>"],
  "empathyResponse": "<2-3 warm, non-clinical sentences acknowledging their feelings and offering gentle encouragement. Use 'you' not 'the patient'>",
  "writingPrompt": "<one thoughtful follow-up question to deepen reflection>"
}`;

    const raw = await this.generate(prompt, { temperature: 0.3, maxTokens: 600 });
    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      return {
        sentiment: 'neutral',
        sentimentScore: 50,
        wellbeingScore: 50,
        emotions: ['reflective'],
        keyThemes: ['daily experience'],
        empathyResponse: "Thank you for sharing your thoughts today. Every entry is a meaningful step in your journey.",
        writingPrompt: "What's one small thing you're grateful for today?"
      };
    }
  },

  /* ── Scanner VASI Analysis ──────────────────────────── */
  async analyseVASI(base64Image, mimeType, bodyRegion) {
    const prompt = `You are a dermatology AI assistant specialising in vitiligo assessment. Analyse this skin image captured by a vitiligo patient.

Body region: ${bodyRegion || 'unspecified'}

IMPORTANT: This is a prototype demonstration. You will NOT make any clinical diagnosis. Your role is to provide an educational VASI-style estimate for the patient to track trends over time. Always remind the user to consult their dermatologist.

Return a JSON object ONLY — no markdown, no extra text:
{
  "vasiEstimate": <number 0.0-10.0, one decimal>,
  "areaCoverage": <number 0.0-100.0, one decimal, percentage>,
  "depigmentation": "complete" | "partial" | "minimal",
  "imageQuality": "good" | "acceptable" | "poor",
  "observations": "<2-3 sentences describing what is visible in educational terms>",
  "recommendation": "<one sentence advising next step, always recommend professional review>",
  "disclaimer": "This is an AI estimate for self-tracking only. Always consult your dermatologist for clinical assessment."
}

If the image does not appear to show skin or is unclear, set vasiEstimate to null and explain in observations.`;

    const raw = await this.vision(base64Image, mimeType, prompt);
    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      return {
        vasiEstimate: null,
        areaCoverage: null,
        depigmentation: 'partial',
        imageQuality: 'poor',
        observations: 'The image quality or framing made it difficult to perform an accurate assessment. Please retake with better lighting and ensure the affected skin area is clearly visible within the guide oval.',
        recommendation: 'Please retake the image and consult your dermatologist for professional assessment.',
        disclaimer: 'This is an AI estimate for self-tracking only.'
      };
    }
  },

  /* ── Dashboard Nudge ────────────────────────────────── */
  async generateDashboardNudge(userName, vasiScore, wellbeingScore, streak) {
    const prompt = `You are VitaCare AI's empathetic wellness coach. Generate a brief, warm, personalised morning nudge for a vitiligo patient.

Patient: ${userName}
Current VASI score: ${vasiScore ?? 'unknown'} (lower is better, max 10)
Mental wellbeing score: ${wellbeingScore ?? 'unknown'} / 100
Day streak: ${streak ?? 0} days

Write 1 encouraging sentence (max 25 words) that acknowledges their progress and motivates them today. Be warm and specific to their data. Do NOT use generic phrases like "Keep it up!". Return ONLY the sentence, no quotes.`;

    try {
      const text = await this.generate(prompt, { temperature: 0.85, maxTokens: 60 });
      return text.trim();
    } catch {
      return null;
    }
  }
};

window.GeminiAI = GeminiAI;
