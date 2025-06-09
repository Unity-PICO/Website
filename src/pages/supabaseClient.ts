import { createClient } from '@supabase/supabase-js';

<<<<<<< HEAD
const supabaseUrl = 'http://117.173.67.75:8000';
=======
const supabaseUrl = 'https://wulingshu.cn:1662';
>>>>>>> c61be9b70f26346a27366c8b2552e49ed144ef69
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzQ4NjIwODAwLCJleHAiOjE5MDYzODcyMDB9.lQkfm2ZYNsDUul8fL4bEzoOaOEk5VTsOeLus_RiyUBw';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default supabase;
