/* supabase-client.js — Initialise the shared Supabase client (window.SupabaseClient)
 * Must be loaded AFTER: supabase CDN UMD build + supabase-config.js
 */
(function () {
  if (typeof window.supabase === 'undefined') {
    console.error('[VitaCare] Supabase SDK not loaded. Add the CDN <script> before supabase-client.js');
    return;
  }
  if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_ANON === 'undefined') {
    console.error('[VitaCare] SUPABASE_URL / SUPABASE_ANON not defined. Add supabase-config.js first.');
    return;
  }

  window.SupabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
    auth: {
      autoRefreshToken:    true,
      persistSession:      true,   // Supabase stores session in localStorage automatically
      detectSessionInUrl:  true,   // Processes #access_token=… hash on callback page
    },
  });

  console.log('[VitaCare] Supabase client initialised →', SUPABASE_URL);
})();
