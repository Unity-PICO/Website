
const { createClient } = require('@supabase/supabase-js');

// 请替换为你自己的 Supabase URL 和匿名密钥
const supabaseUrl = 'https://vbzpukdepfdipvfyetvx.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZienB1a2RlcGZkaXB2ZnlldHZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzk3ODgwMjIsImV4cCI6MjA1NTM2NDAyMn0.mJfBm81w0ZWnCz0a08NMe4X8nuzk2rohtTLOXC9qAW4';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function loginUser(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password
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
        password: '123456'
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
