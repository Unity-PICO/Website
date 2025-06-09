import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wulingshu.cn:1662';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzQ4NjIwODAwLCJleHAiOjE5MDYzODcyMDB9.lQkfm2ZYNsDUul8fL4bEzoOaOEk5VTsOeLus_RiyUBw';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default supabase;
