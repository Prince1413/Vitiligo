/* api.js — VitaCare backend client routing through n8n workflow
 * All AI processing happens server-side via n8n → Gemini.
 * No API keys are stored or exposed on the frontend.
 */

const N8N_WEBHOOK = 'https://princemusic.app.n8n.cloud/webhook-test/patient-monitoring';

const VitaCareAPI = {

  /**
   * Submit a patient assessment to the n8n workflow.
   * n8n then calls Gemini server-side and returns the AI result.
   *
   * @param {Object} opts
   * @param {string}  opts.patientId         - User email / identifier
   * @param {string}  [opts.imageUrl]        - Base64 data URL or public image URL
   * @param {string}  [opts.questionnaireText] - Journal text + PHQ-9 answers
   * @param {Function} [opts.onLoading]      - Called when request starts
   * @param {Function} [opts.onSuccess]      - Called with parsed response
   * @param {Function} [opts.onError]        - Called with error message
   */
  async submitAssessment({ patientId, imageUrl = '', questionnaireText = '', onLoading, onSuccess, onError } = {}) {
    if (onLoading) onLoading();

    const payload = {
      patient_id:          patientId,
      image_url:           imageUrl,
      questionnaire_text:  questionnaireText,
    };

    try {
      const res = await fetch(N8N_WEBHOOK, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(`Server responded with status ${res.status}`);

      // n8n may return JSON or nothing — handle both
      let data = {};
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await res.json();
      }

      if (onSuccess) onSuccess(data);
      return { ok: true, data };
    } catch (err) {
      console.error('[VitaCare API] Submission failed:', err);
      if (onError) onError(err.message || 'Network error. Please try again.');
      return { ok: false, error: err.message };
    }
  },

  /* ── Convenience: Journal NLP analysis ───────────────── */
  async analyseJournal(text, mood) {
    const user = window.Auth ? Auth.getUser() : null;
    return this.submitAssessment({
      patientId:         user?.email || 'anonymous',
      questionnaireText: `[MOOD: ${mood || 'not selected'}]\n\n${text}`,
      imageUrl:          '',
    });
  },

  /**
   * Skin scan VASI analysis.
   * ⚠️  imageUrl MUST be a real URL (Supabase signed URL) — NOT a base64 data URL.
   *    n8n will reject base64 strings as invalid URLs.
   *    Use DB.uploadScanImage() first to get a signed URL.
   *
   * @param {string} imageUrl  – Supabase signed URL pointing to the uploaded image
   * @param {string} region    – Body region selected by user
   */
  async analyseImage(imageUrl, region) {
    const user = window.Auth ? Auth.getUser() : null;
    return this.submitAssessment({
      patientId:         user?.email || 'anonymous',
      imageUrl,                                        // ← must be a proper URL
      questionnaireText: `body_region: ${region || 'unspecified'}`,
    });
  },

  /* ── Convenience: Dashboard nudge ─────────────────────── */
  async getDashboardNudge(userName, vasiScore, wellbeingScore, streak) {
    const user = window.Auth ? Auth.getUser() : null;
    return this.submitAssessment({
      patientId:         user?.email || 'anonymous',
      questionnaireText: JSON.stringify({ type: 'nudge', userName, vasiScore, wellbeingScore, streak }),
      imageUrl:          '',
    });
  },
};

window.VitaCareAPI = VitaCareAPI;
// Keep GeminiAI alias removed — use VitaCareAPI everywhere
