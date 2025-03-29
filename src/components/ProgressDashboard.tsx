import { useRequest } from 'umi';
import { Progress, Button, message, Spin } from 'antd';
import supabase from '@/supabaseClient';
import {sleep} from "@antfu/utils";

export default () => {
  // 获取用户设置
  const { data: settings, error: settingsError, loading: settingsLoading } = useRequest(async () => {
    const user = await supabase.auth.getUser();
    if (!user.data.user) {
      throw new Error('用户未登录');
    }
    const {data} = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.data.user.id)
      .single()
    // 打印用户设置到控制台
    console.log('获取到的用户设置:', data || {target_words: 50, target_minutes: 30});
    if (!data) console.log('用户设置失败');
    return settings || {target_words: 50, target_minutes: 30};
  });

  // 获取当日学习数据
  const { data: studyData, error: studyError, loading: studyLoading } = useRequest(async () => {
      const user = await supabase.auth.getUser();
      if (!user.data.user) {
        throw new Error('用户未登录');
      }
      // const today = new Date().toISOString().split('T')[0];
      const { data } = await supabase
        .from('daily_study')
        .select('*')
        .eq('user_id', user.data.user.id)
        .single();
      // 打印当日学习数据到控制台
      console.log('获取到的当日学习数据:', data || { total_words: 0, total_minutes: 0 });
      if(!data) console.log('当日学习数据失败');
      return studyData || { total_words: 0, total_minutes: 0 };
  });

  const isLoading = settingsLoading || studyLoading;

  if (isLoading) {
    return <Spin tip="正在加载数据..." />;
  }

  if(!settingsError) console.log('settings right');

  if (!settings || !studyData) {
    if (!settings) {
      console.log('用户设置数据加载失败');
    }
    if (!studyData) {
      console.log('当日学习数据加载失败');
    }
    return <div>数据加载失败，请稍后重试</div>;
  }

  return (
    <div className="progress-panel">
      <div className="progress-item">
        <h3>单词进度 ({studyData.total_words}/{settings.target_words})</h3>
        <Progress
          percent={(Number(studyData.total_words) / Number(settings.target_words) * 100) || 0}
          status="active"
        />
      </div>

      <div className="progress-item">
        <h3>学习时长 ({studyData.total_minutes}分钟/{settings.target_minutes}分钟)</h3>
        <Progress
          percent={(Number(studyData.total_minutes) / Number(settings.target_minutes) * 100) || 0}
          status="active"
        />
      </div>
    </div>
  );
};
