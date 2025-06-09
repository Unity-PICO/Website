const { createClient } = require('@supabase/supabase-js');

// 请替换为你自己的 Supabase URL 和匿名密钥
<<<<<<< HEAD
const supabaseUrl = 'http://117.173.67.75:8000';
=======
const supabaseUrl = 'https://wulingshu.cn:1662';
>>>>>>> c61be9b70f26346a27366c8b2552e49ed144ef69
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzQ4NjIwODAwLCJleHAiOjE5MDYzODcyMDB9.lQkfm2ZYNsDUul8fL4bEzoOaOEk5VTsOeLus_RiyUBw';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function loginUser(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email,
    password: password,
  });
  if (error) {
    console.error('登录错误:', error.message);
    return null;
  }
  return data;
}

async function printUserData() {
  const userCredentials = {
    email: 'tbvan@qq.com',
    password: '123456',
  };
  const user = await loginUser(userCredentials.email, userCredentials.password);
  if (!user) {
    console.error('无法登录用户');
    return;
  }

  try {
    // 此时可以获取用户信息并进行后续操作
    const { data: settings, error: settingsError } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.user.id)
      .single();

    if (settingsError) {
      throw new Error(`获取用户设置时出错: ${settingsError.message}`);
    }

    const today = new Date().toISOString().split('T')[0];
    const { data: studyData, error: studyError } = await supabase
      .from('daily_study')
      .select('*')
      .eq('user_id', user.user.id)
      .eq('study_date', today)
      .single();

    if (studyError) {
      throw new Error(`获取当日学习数据时出错: ${studyError.message}`);
    }

    console.log('当前用户设置:', settings);
    console.log('当前学习记录:', studyData);
  } catch (error) {
    console.error('发生错误:', error.message);
  }
}

printUserData();
