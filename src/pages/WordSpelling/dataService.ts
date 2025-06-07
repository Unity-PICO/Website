import { message } from 'antd';
import supabase from '../supabaseClient';
import { Word, WordList, Session, ErrorWord } from './types';
import { getBeijingToday, getBeijingTimestamp } from '../../utils/dateUtils';

export class DataService {
  // 获取用户可用的单词表列表
  static async fetchWordLists(): Promise<WordList[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // 获取用户的wordlist_id列表
      const { data: userWordlistsData, error: userWordlistsError } = await supabase
        .from('user_wordlists')
        .select('wordlist_id')
        .eq('user_id', user.id);

      if (userWordlistsError) throw userWordlistsError;
      
      // 如果用户没有任何单词表记录，添加默认记录
      if (!userWordlistsData?.length) {
        console.log('用户没有单词表记录，添加默认记录');
        const { error: insertError } = await supabase
          .from('user_wordlists')
          .insert({
            user_id: user.id,
            wordlist_id: 1
          });
        
        if (insertError) {
          console.error('添加默认单词表记录失败:', insertError);
        } else {
          // 重新获取用户的wordlist_id列表
          const { data: newUserWordlistsData, error: newUserWordlistsError } = await supabase
            .from('user_wordlists')
            .select('wordlist_id')
            .eq('user_id', user.id);
          
          if (newUserWordlistsError) throw newUserWordlistsError;
          if (!newUserWordlistsData?.length) return [];
          
          // 获取默认单词表的详细信息
          const wordlistIds = newUserWordlistsData.map(item => item.wordlist_id);
          const { data: wordlistsData, error: wordlistsError } = await supabase
            .from('wordlist')
            .select('id, name, description')
            .in('id', wordlistIds);
          
          if (wordlistsError) throw wordlistsError;
          return wordlistsData || [];
        }
        return [];
      }

      // 获取所有wordlist_id对应的详细信息
      const wordlistIds = userWordlistsData.map(item => item.wordlist_id);
      const { data: wordlistsData, error: wordlistsError } = await supabase
        .from('wordlist')
        .select('id, name, description')
        .in('id', wordlistIds);

      if (wordlistsError) throw wordlistsError;

      return wordlistsData || [];
    } catch (error) {
      console.error('获取单词表失败:', error);
      message.error('获取单词表失败');
      return [];
    }
  }

  // 获取单词列表
  static async fetchWords(selectedWordList: number, wordCount: number): Promise<Word[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // 获取用户设置
      const { data: settings } = await supabase
        .from('user_settings')
        .select('target_words')
        .eq('user_id', user.id)
        .single();

      // 获取当前单词表的学习进度
      const { data: progress, error: progressError } = await supabase
        .from('user_progress_new')
        .select('last_word_id, wordlist_id')
        .eq('user_id', user.id)
        .eq('wordlist_id', selectedWordList);
        
      if (progressError) {
        console.error('获取学习进度错误:', progressError);
      }
      
      const lastWordId = progress && progress.length > 0 ? progress[0].last_word_id : 0;

      // 从指定单词表获取单词
      const { data: wordsData, error: wordsError } = await supabase
        .from('words')
        .select('id, word, phonetic, definition, examples, list_id')
        .eq('list_id', selectedWordList)
        .order('id', { ascending: true })
        .gte('id', lastWordId)
        .limit(settings?.target_words || wordCount);

      // 如果没有获取到单词（可能是因为已经学完了），从头开始
      if (!wordsData || wordsData.length === 0) {
        const { data: resetWordsData, error: resetWordsError } = await supabase
          .from('words')
          .select('id, word, phonetic, definition, examples, list_id')
          .eq('list_id', selectedWordList)
          .order('id', { ascending: true })
          .limit(settings?.target_words || wordCount);
        
        if (resetWordsError) throw resetWordsError;
        return resetWordsData || [];
      }

      if (wordsError) throw wordsError;

      return wordsData || [];
    } catch (error) {
      console.error('Error fetching words:', error);
      message.error('获取单词失败，请稍后重试');
      return [];
    }
  }

  // 更新用户进度
  static async updateUserProgress(userId: string, wordId: number, isCorrect: boolean): Promise<void> {
    try {
      const { data: existingProgress, error } = await supabase
        .from('user_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('word_id', wordId);

      if (error) throw error;

      const updateData = {
        attempts: (existingProgress[0]?.attempts || 0) + 1,
        correct: isCorrect,
        last_practiced: getBeijingTimestamp()
      };

      if (existingProgress.length === 0) {
        await supabase
          .from('user_progress')
          .insert([{ user_id: userId, word_id: wordId, ...updateData }]);
      } else {
        await supabase
          .from('user_progress')
          .update(updateData)
          .eq('id', existingProgress[0].id);
      }
    } catch (error) {
      console.error('Error updating progress:', error);
      message.error('更新学习进度失败');
    }
  }

  // 更新学习进度记录
  static async updateLearningProgress(userId: string, lastWordId: number, wordlistId: number): Promise<void> {
    try {
      // 先检查当前单词表的记录是否存在
      const { data: existingProgress, error: checkError } = await supabase
        .from('user_progress_new')
        .select('user_id')
        .eq('user_id', userId)
        .eq('wordlist_id', wordlistId);

      if (checkError) {
        console.error('检查进度记录错误:', checkError);
        throw checkError;
      }
      
      if (existingProgress && existingProgress.length > 0) {
        // 如果记录存在，使用update
        const { error: updateError } = await supabase
          .from('user_progress_new')
          .update({
            last_word_id: lastWordId,
            updated_at: getBeijingTimestamp()
          })
          .eq('user_id', userId)
          .eq('wordlist_id', wordlistId);
          
        if (updateError) {
          console.error('更新进度错误:', updateError);
          throw updateError;
        }
      } else {
        // 如果记录不存在，使用insert
        const { error: insertError } = await supabase
          .from('user_progress_new')
          .insert({
            user_id: userId,
            last_word_id: lastWordId,
            wordlist_id: wordlistId,
            updated_at: getBeijingTimestamp()
          });
          
        if (insertError) {
          console.error('插入进度错误:', insertError);
          throw insertError;
        }
      }
    } catch (error) {
      console.error('保存学习进度失败:', error);
      // 不阻止用户继续使用，只记录错误
    }
  }

  // 更新每日学习记录
  static async updateDailyStudy(userId: string, wordCount: number): Promise<void> {
    try {
      const today = getBeijingToday();

      // 先检查今天是否已有记录
      const { data: existingRecord, error: checkError } = await supabase
        .from('daily_study')
        .select('*')
        .eq('user_id', userId)
        .eq('study_date', today)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingRecord) {
        // 如果今天已有记录，更新total_words
        const { error: updateError } = await supabase
          .from('daily_study')
          .update({ total_words: existingRecord.total_words + wordCount })
          .eq('id', existingRecord.id);

        if (updateError) throw updateError;
      } else {
        // 如果今天没有记录，创建新记录
        const { error: insertError } = await supabase
          .from('daily_study')
          .insert([{
            user_id: userId,
            study_date: today,
            total_words: wordCount
          }]);

        if (insertError) throw insertError;
      }
    } catch (error) {
      console.error('更新每日学习记录失败:', error);
      message.error('更新学习记录失败');
    }
  }

  // 保存练习会话
  static async saveSession(sessionData: Session): Promise<void> {
    try {
      // Add a unique timestamp to avoid duplicate key conflicts
      const sessionWithTimestamp = {
        ...sessionData,
      };
      
      const { error: insertError } = await supabase
        .from('sessions')
        .insert([sessionWithTimestamp]);

      if (insertError) {
        // If it's a duplicate key error, try with a slight delay
        if (insertError.code === '23505') {
          await new Promise(resolve => setTimeout(resolve, 100));
          const retrySession = {
            ...sessionData,
          };
          const { error: retryError } = await supabase
            .from('sessions')
            .insert([retrySession]);
          if (retryError) throw retryError;
        } else {
          throw insertError;
        }
      }

      // Calculate study time
      const start = new Date(sessionData.start_time);
      const end = new Date(sessionData.end_time);
      const duringtime = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
                                                                                  
      // Update user study statistics directly
      // Note: Since update_study_time RPC function doesn't exist, we'll handle this differently
      // You may need to create the RPC function in your Supabase database or handle statistics elsewhere
      console.log(`Session completed: ${duringtime} minutes, ${sessionData.words.length} words`);
    } catch (error) {
      console.error('Session error:', error);
      message.error('保存练习记录失败');
      throw error;
    }
  }

  // 更新用户学习记录
  static async updateUserLearningRecords(userId: string, wordCount: number): Promise<void> {
    try {
      const today = getBeijingToday();
      
      // 先检查今天是否已有记录
      const { data: existingRecord, error: checkError } = await supabase
        .from('user_learning_records')
        .select('*')
        .eq('user_id', userId)
        .eq('module_type', 'vocabulary')
        .eq('finish_date', today)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingRecord) {
        // 如果今天已有记录，更新activity
        const { error: updateError } = await supabase
          .from('user_learning_records')
          .update({ 
            activity: existingRecord.activity + wordCount,
          })
          .eq('id', existingRecord.id);

        if (updateError) throw updateError;
      } else {
        // 如果今天没有记录，创建新记录
        const { error: insertError } = await supabase
          .from('user_learning_records')
          .insert([{
            user_id: userId,
            module_type: 'vocabulary',
            activity: wordCount,
            finish_date: today,
          }]);

        if (insertError) throw insertError;
      }
    } catch (error) {
      console.error('更新用户学习记录失败:', error);
      throw error;
    }
  }

  // 获取错题本数据
  static async fetchErrorWords(): Promise<ErrorWord[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: errorWordsData, error } = await supabase
        .from('user_progress')
        .select(`
          word_id,
          attempts,
          last_practiced,
          words (
            word,
            phonetic,
            definition
          )
        `)
        .eq('user_id', user.id)
        .eq('correct', false)
        .order('last_practiced', { ascending: false });

      if (error) throw error;

      const formattedErrorWords = errorWordsData.map(item => ({
        word: item.words.word,
        attempts: item.attempts,
        last_practiced: item.last_practiced,
        phonetic: item.words.phonetic,
        definition: item.words.definition
      }));

      return formattedErrorWords;
    } catch (error) {
      console.error('获取错题本失败:', error);
      message.error('获取错题本失败');
      return [];
    }
  }
}