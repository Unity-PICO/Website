import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://vbzpukdepfdipvfyetvx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZienB1a2RlcGZkaXB2ZnlldHZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzk3ODgwMjIsImV4cCI6MjA1NTM2NDAyMn0.mJfBm81w0ZWnCz0a08NMe4X8nuzk2rohtTLOXC9qAW4';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default supabase;
