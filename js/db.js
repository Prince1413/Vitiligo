/* db.js — All Supabase database operations for VitaCare AI
 *
 * Tables:
 *   public.users          – extended profile (id, email, has_seen_tutorial)
 *   public.patient_history – scan records (user_id, vasi_score, region, n8n_response, image_path)
 *
 * Storage:
 *   'scans' bucket        – private bucket; images stored as {user_id}/{timestamp}.jpg
 *                           accessed via time-limited signed URLs
 *
 * RLS ensures each user can only read/write their own rows and files.
 * Falls back gracefully if SupabaseClient is unavailable (offline / misconfigured).
 */

const DB = {

  /* ── Internal helper ────────────────────────────────── */
  _client() { return window.SupabaseClient || null; },

  async _userId() {
    const sb = this._client();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    return user?.id || null;
  },

  /* ════════════════════════════════════════════════════
     USERS TABLE
     ════════════════════════════════════════════════════ */

  /**
   * Upsert a user profile row right after OAuth login.
   * The DB trigger handles automatic creation, but we call this
   * explicitly to handle edge-cases on first login.
   */
  async upsertUser(supabaseUser) {
    const sb = this._client();
    if (!sb || !supabaseUser) return null;

    const { data, error } = await sb
      .from('users')
      .upsert({ id: supabaseUser.id, email: supabaseUser.email }, { onConflict: 'id' })
      .select()
      .single();

    if (error && error.code !== '23505') { // Ignore duplicate key
      console.error('[DB] upsertUser error:', error.message);
    }
    return data;
  },

  /**
   * Returns true if the user has already completed the onboarding tour.
   * Defaults to true on error (don't show tour if DB unavailable).
   */
  async hasSeenTutorial() {
    const sb  = this._client();
    const uid = await this._userId();
    if (!sb || !uid) return true;

    const { data, error } = await sb
      .from('users')
      .select('has_seen_tutorial')
      .eq('id', uid)
      .maybeSingle();

    if (error) { console.error('[DB] hasSeenTutorial error:', error.message); return true; }
    return data?.has_seen_tutorial ?? false;
  },

  /** Mark the tutorial as seen so it never shows again for this user. */
  async markTutorialSeen() {
    const sb  = this._client();
    const uid = await this._userId();
    if (!sb || !uid) return;

    const { error } = await sb
      .from('users')
      .update({ has_seen_tutorial: true })
      .eq('id', uid);

    if (error) console.error('[DB] markTutorialSeen error:', error.message);
  },

  /* ════════════════════════════════════════════════════
     PATIENT HISTORY TABLE
     ════════════════════════════════════════════════════ */

  /**
   * Save one scan result to the database.
   * @param {object} opts
   * @param {number}  opts.vasiScore    – VASI numeric score
   * @param {string}  opts.region       – Body region label
   * @param {object}  [opts.n8nResponse]– Full JSON response from n8n workflow
   */
  async saveScan({ vasiScore, region, n8nResponse = {}, imageStoragePath = null }) {
    const sb  = this._client();
    const uid = await this._userId();
    if (!sb || !uid) {
      console.warn('[DB] saveScan: not authenticated, skipping DB write');
      return null;
    }

    const { data, error } = await sb
      .from('patient_history')
      .insert({
        user_id:      uid,
        vasi_score:   vasiScore,
        region:       region || 'Unknown',
        n8n_response: n8nResponse,
        image_path:   imageStoragePath,   // Storage path e.g. '{uid}/{ts}.jpg'
      })
      .select()
      .single();

    if (error) console.error('[DB] saveScan error:', error.message);
    else console.log('[DB] Scan saved to Supabase:', data?.id);
    return data;
  },

  /**
   * Fetch the current user's scan history, newest first.
   * @param {number} limit – Max rows to return (default 100)
   */
  async getHistory(limit = 100) {
    const sb = this._client();
    if (!sb) return [];

    const { data, error } = await sb
      .from('patient_history')
      .select('id, vasi_score, region, n8n_response, image_path, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) { console.error('[DB] getHistory error:', error.message); return []; }
    return data || [];
  },

  /* ════════════════════════════════════════════════════
     SUPABASE STORAGE – 'scans' bucket
     ════════════════════════════════════════════════════ */

  /**
   * Upload a skin scan image to Supabase Storage and return
   * a time-limited signed URL (60 min) which n8n uses to fetch and analyse it.
   *
   * The image is stored privately under: scans/{user_id}/{timestamp}.{ext}
   * RLS in Storage ensures only the owner can upload/view their own files.
   *
   * @param {string} dataUrl  – base-64 data URL (e.g. "data:image/jpeg;base64,...")
   * @param {string} [mime]   – MIME type (auto-inferred from dataUrl if omitted)
   * @returns {Promise<{ signedUrl: string|null, path: string|null }>}
   */
  async uploadScanImage(dataUrl, mime) {
    const sb  = this._client();
    const uid = await this._userId();
    if (!sb || !uid) {
      console.warn('[DB] uploadScanImage: not authenticated');
      return { signedUrl: null, path: null };
    }

    // ── 1. Parse the data URL ──────────────────────────────
    const parts    = dataUrl.split(',');
    const mimeType = mime || (parts[0].match(/:(.*?);/)?.[1] ?? 'image/jpeg');
    const b64      = parts[1];
    if (!b64) {
      console.error('[DB] uploadScanImage: dataUrl appears empty or malformed');
      return { signedUrl: null, path: null };
    }

    // ── 2. Convert base64 → Blob ───────────────────────────
    let blob;
    try {
      const byteChars = atob(b64);
      const byteArr   = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteArr[i] = byteChars.charCodeAt(i);
      }
      blob = new Blob([byteArr], { type: mimeType });
    } catch (e) {
      console.error('[DB] uploadScanImage: base64 decode failed', e);
      return { signedUrl: null, path: null };
    }

    // ── 3. Upload to 'scans' bucket ───────────────────────
    const ext  = mimeType.split('/')[1]?.split(';')[0] || 'jpg';
    const path = `${uid}/${Date.now()}.${ext}`;

    const { error: uploadError } = await sb.storage
      .from('scans')
      .upload(path, blob, {
        contentType: mimeType,
        upsert:      false,
        cacheControl: '3600',
      });

    if (uploadError) {
      console.error('[DB] uploadScanImage upload error:', uploadError.message);
      return { signedUrl: null, path: null };
    }

    // ── 4. Generate signed URL (1-hour window for n8n to fetch) ──
    const { data: urlData, error: urlError } = await sb.storage
      .from('scans')
      .createSignedUrl(path, 3600);  // 3600 s = 1 hour

    if (urlError) {
      console.error('[DB] uploadScanImage signed URL error:', urlError.message);
      // File was uploaded but URL generation failed — return path so it's not lost
      return { signedUrl: null, path };
    }

    console.log('[DB] Scan image uploaded to Storage →', path);
    return { signedUrl: urlData.signedUrl, path };
  },
};

window.DB = DB;
