import { useState, useEffect, useRef, useCallback } from 'react';
import { message } from 'antd';
import { useNavigate } from 'umi';
import supabase from '../supabaseClient';
import { Word, WordList, Session, ErrorWord } from './types';
import { DataService } from './dataService';
import { getBeijingTimestamp } from '../../utils/dateUtils';
import { speechService } from './speechService';

export const useWordSpelling = () => {
  const [wordCount, setWordCount] = useState(5);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [words, setWords] = useState<Word[]>([]);
  const [inputLetters, setInputLetters] = useState<string[]>([]);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [sessionResults, setSessionResults] = useState<boolean[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const sessionResultsRef = useRef<boolean[]>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const navigate = useNavigate();
  const [errorWords, setErrorWords] = useState<ErrorWord[]>([]);
  const [isErrorBookVisible, setIsErrorBookVisible] = useState(false);
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [selectedWordList, setSelectedWordList] = useState<number | null>(null);
  const [isErrorPracticeMode, setIsErrorPracticeMode] = useState(false);
  const [errorPracticeWords, setErrorPracticeWords] = useState<Word[]>([]);

  // 获取用户可用的单词表列表
  useEffect(() => {
    const fetchWordLists = async () => {
      const lists = await DataService.fetchWordLists();
      if (lists.length > 0) {
        setWordLists(lists);
        setSelectedWordList(lists[0].id);
      } else {
        setWordLists([]);
      }
    };

    fetchWordLists();
  }, []);

  // 获取单词列表
  useEffect(() => {
    const fetchWords = async () => {
      // 如果是错题练习模式，不重新获取单词
      if (isErrorPracticeMode) return;
      
      if (!selectedWordList) return;
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      setIsLoading(true);
      try {
        const wordsData = await DataService.fetchWords(selectedWordList, wordCount);
        
        // 获取用户设置中的目标单词数
        const { data: settings } = await supabase
          .from('user_settings')
          .select('target_words')
          .eq('user_id', user.id)
          .single();

        if (settings?.target_words && settings.target_words !== wordCount) {
          setWordCount(settings.target_words);
        }

        if (wordsData.length > 0) {
          setWords(wordsData);
          setStartTime(new Date());
          speechService.speakWord(wordsData[0].word);
        } else {
          setWords([]);
        }
      } catch (error) {
        console.error('Error fetching words:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWords();
  }, [selectedWordList, wordCount, isErrorPracticeMode]);

  // 键盘事件监听
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLoading) return;

      if (result) {
        if (e.key === 'Enter' && result) {
          if (currentWordIndex < words.length - 1) {
            goToWord(currentWordIndex + 1);
            setInputLetters([]);
            setResult(null);
          } else {
            completeSession();
          }
        }
        return;
      }

      const key = e.key.toLowerCase();
      // 字母输入
      if (/^[a-z]$/.test(key)) {
        setInputLetters(prev => [...prev, key.toUpperCase()]);
      }
      // 退格删除
      if (key === 'backspace') {
        setInputLetters(prev => prev.slice(0, -1));
      }
      // 提交答案
      if (key === 'enter' && inputLetters.length > 0) {
        handleSubmit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inputLetters, result, isLoading, currentWordIndex, words.length]);

  // 获取错题本数据
  useEffect(() => {
    const fetchErrorWords = async () => {
      const errorWordsData = await DataService.fetchErrorWords();
      setErrorWords(errorWordsData);
    };

    fetchErrorWords();
  }, []);

  // 提交答案处理
  const handleSubmit = async () => {
    if (isLoading || !words[currentWordIndex]) return;

    const currentWord = words[currentWordIndex];
    const userInput = inputLetters.join('').toLowerCase();
    const isCorrect = userInput === currentWord.word;

    setResult(isCorrect ? 'correct' : 'wrong');
    sessionResultsRef.current = [...sessionResults, isCorrect];
    setSessionResults(sessionResultsRef.current);

    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      if (user && selectedWordList) {
        await DataService.updateUserProgress(user.id, currentWord.id, isCorrect);
        await DataService.updateLearningProgress(user.id, words[words.length - 1].id, selectedWordList);
      }
    } catch (error) {
      console.error('User error:', error);
      message.error('用户验证失败');
    }

    if (isCorrect && currentWordIndex === words.length - 1) {
      completeSession();
    }
  };

  // 跳转到指定单词
  const goToWord = (index: number) => {
    setCurrentWordIndex(index);
    speechService.speakWord(words[index].word);
  };

  // 完成整个练习
  const completeSession = async () => {
    if (!startTime) return;

    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      // 如果是错题练习模式
      if (isErrorPracticeMode) {
        const isCorrect = sessionResultsRef.current[0] === true;
        message.success(isCorrect ? '错题练习完成！答对了！' : '继续加油，多练习几次！');
        
        // 刷新错题本数据
        const errorWordsData = await DataService.fetchErrorWords();
        setErrorWords(errorWordsData);
        
        // 退出错题练习模式
        exitErrorPractice();
        return;
      }

      // 正常练习模式的完成逻辑
      const sessionData: Session = {
        user_id: user?.id || 'anonymous',
        words: words.map(w => w.word),
        results: sessionResultsRef.current,
        start_time: startTime.toISOString(),
        end_time: getBeijingTimestamp()
      };

      await DataService.saveSession(sessionData);

      // 更新每日学习记录和用户学习记录
      if (user?.id) {
        await DataService.updateDailyStudy(user.id, words.length);
        await DataService.updateUserLearningRecords(user.id, words.length);
      }

      message.success('练习完成！');
      navigate("/welcome");
    } catch (error) {
      console.error('Complete session error:', error);
    }
  };

  // 跳过当前单词
  const handleSkip = async () => {
    if (isLoading) return;

    const currentWord = words[currentWordIndex];
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      if (user) {
        await DataService.updateUserProgress(user.id, currentWord.id, false);
      }

      sessionResultsRef.current = [...sessionResults, false];
      setSessionResults(sessionResultsRef.current);

      if (currentWordIndex < words.length - 1) {
        goToWord(currentWordIndex + 1);
      } else {
        completeSession();
      }
    } catch (error) {
      console.error('Skip error:', error);
    } finally {
      setInputLetters([]);
      setResult(null);
    }
  };

  const speakWord = useCallback((text: string) => {
    speechService.speakWord(text);
  }, []);

  // 开始错题练习
  const startErrorPractice = useCallback(async (targetWord: string) => {
    try {
      setIsLoading(true);
      
      // 从错题本中找到目标单词的完整信息
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 获取该错题单词的完整信息
      const { data: wordData, error } = await supabase
        .from('words')
        .select('*')
        .eq('word', targetWord)
        .single();

      if (error || !wordData) {
        message.error('未找到该单词信息');
        return;
      }

      // 设置错题练习模式
      setIsErrorPracticeMode(true);
      setErrorPracticeWords([wordData]);
      setWords([wordData]);
      setCurrentWordIndex(0);
      setInputLetters([]);
      setResult(null);
      setSessionResults([]);
      sessionResultsRef.current = [];
      setStartTime(new Date());
      
      // 播放单词发音
      speechService.speakWord(wordData.word);
      
    } catch (error) {
      console.error('开始错题练习失败:', error);
      message.error('开始错题练习失败');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 退出错题练习模式
  const exitErrorPractice = useCallback(async () => {
    setIsErrorPracticeMode(false);
    setErrorPracticeWords([]);
    setInputLetters([]);
    setResult(null);
    setSessionResults([]);
    sessionResultsRef.current = [];
    setCurrentWordIndex(0);
    
    // 重新加载正常的单词列表
    if (selectedWordList) {
      setIsLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        
        const wordsData = await DataService.fetchWords(selectedWordList, wordCount);
        
        if (wordsData.length > 0) {
          setWords(wordsData);
          setStartTime(new Date());
          speechService.speakWord(wordsData[0].word);
        } else {
          setWords([]);
        }
      } catch (error) {
        console.error('Error reloading words:', error);
      } finally {
        setIsLoading(false);
      }
    }
  }, [selectedWordList, wordCount]);

  return {
    // State
    wordCount,
    currentWordIndex,
    words,
    inputLetters,
    result,
    sessionResults,
    isLoading,
    errorWords,
    isErrorBookVisible,
    wordLists,
    selectedWordList,
    isErrorPracticeMode,
    errorPracticeWords,
    
    // Actions
    setInputLetters,
    setResult,
    setIsErrorBookVisible,
    setSelectedWordList,
    handleSubmit,
    handleSkip,
    goToWord,
    speakWord,
    completeSession,
    startErrorPractice,
    exitErrorPractice
  };
};