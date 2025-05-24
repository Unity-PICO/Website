import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button, message, Row, Col, Progress, Card, Typography, Space, Skeleton, Modal, List, Select } from 'antd';
import { SoundOutlined, LeftOutlined, RightOutlined, CloseCircleOutlined } from '@ant-design/icons';
import supabase from '../supabaseClient';
import axios from 'axios';
import { useNavigate } from 'umi';

const { Title, Text } = Typography;

type UserProgress = {
  id: number;
  user_id: string;
  word_id: number;
  attempts: number;
  correct: boolean;
  last_practiced: string;
};

type Session = {
  user_id: string;
  words: string[];
  results: boolean[];
  start_time: string;
  end_time: string;
};

type Word = {
  id: number;
  word: string;
  phonetic: string;
  definition: string;
  examples: string;
  list_id: number;
};

interface WordList {
  id: number;
  name: string;
  description: string;
}

interface WordListResponse {
  wordlist_id: number;
  wordlists: WordList;
}

const WordSpelling: React.FC = () => {
  const [wordCount, setWordCount] = useState(5);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [words, setWords] = useState<Word[]>([]);
  const [inputLetters, setInputLetters] = useState<string[]>([]);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);
  const [sessionResults, setSessionResults] = useState<boolean[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const sessionResultsRef = useRef<boolean[]>([]);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const navigate = useNavigate();
  const [daylitime] = useState(5);
  const [errorWords, setErrorWords] = useState<Array<{
    word: string;
    attempts: number;
    last_practiced: string;
    phonetic: string;
    definition: string;
  }>>([]);
  const [isErrorBookVisible, setIsErrorBookVisible] = useState(false);
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [selectedWordList, setSelectedWordList] = useState<number | null>(null);

  // 获取用户可用的单词表列表
  useEffect(() => {
    const fetchWordLists = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // 1. 先获取用户的wordlist_id列表
        const { data: userWordlistsData, error: userWordlistsError } = await supabase
          .from('user_wordlists')
          .select('wordlist_id')
          .eq('user_id', user.id);

        if (userWordlistsError) throw userWordlistsError;
        if (!userWordlistsData?.length) return;

        // 2. 获取所有wordlist_id对应的详细信息
        const wordlistIds = userWordlistsData.map(item => item.wordlist_id);
        const { data: wordlistsData, error: wordlistsError } = await supabase
          .from('wordlist')
          .select('id, name, description')
          .in('id', wordlistIds);

        if (wordlistsError) throw wordlistsError;

        if (wordlistsData && wordlistsData.length > 0) {
          setWordLists(wordlistsData);
          setSelectedWordList(wordlistsData[0].id);
        } else {
          setWordLists([]);
        }
      } catch (error) {
        console.error('获取单词表失败:', error);
        message.error('获取单词表失败');
      }
    };

    fetchWordLists();
  }, []);

  // 修改获取单词列表的函数，添加单词表筛选
  useEffect(() => {
    const fetchWords = async () => {
      if (!selectedWordList) return;
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      setIsLoading(true);
      try {
        // 获取用户设置
        const { data: settings } = await supabase
          .from('user_settings')
          .select('target_words')
          .eq('user_id', user.id)
          .single();

        // 获取学习进度
        const { data: progress, error: progressError } = await supabase
          .from('user_progress_new')
          .select('last_word_id')
          .eq('user_id', user.id);
          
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

        if (wordsError) throw wordsError;

        if (settings?.target_words && settings.target_words !== wordCount) {
          setWordCount(settings.target_words);
        }

        if (wordsData && wordsData.length > 0) {
          setWords(wordsData);
          setStartTime(new Date());
          speakWord(wordsData[0].word);
        } else {
          setWords([]);
        }
      } catch (error) {
        console.error('Error fetching words:', error);
        message.error('获取单词失败，请稍后重试');
      } finally {
        setIsLoading(false);
      }
    };

    fetchWords();
  }, [selectedWordList]);

  // 调用 API 进行语音合成
  const speakWord = useCallback(async (text: string) => {
    try {
      const response = await axios.post(
        'https://api.coze.cn/v1/audio/speech',
        {
          voice_id: "7426720361732997129",
          input: text
        },
        {
          headers: {
            "Authorization": "Bearer pat_2zpERMryul7HEZoZ7JeJ5MFNFKxo7WHI1P3nJ8XqapuKH7uVRppL7rCtEfg3StHa",
            "Content-Type": "application/json"
          },
          responseType: 'arraybuffer' // 接收二进制数据
        }
      );

      const url = URL.createObjectURL(new Blob([response.data], { type: 'audio/mpeg' }));
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
      } else {
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.play();
      }
    } catch (error) {
      console.error('Error fetching audio:', error);
      message.error('获取音频失败，请稍后重试');
    }
  }, []);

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
  }, [inputLetters, result, isLoading]);

  // 更新用户进度__单词错误       **需重构**
  const updateUserProgress = async (userId: string, wordId: number, isCorrect: boolean) => {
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
        last_practiced: new Date().toISOString()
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
  };

  // 提交答案处理
  const handleSubmit = async () => {
    if (isLoading || !words[currentWordIndex]) return;

    const currentWord = words[currentWordIndex];
    const userInput = inputLetters.join('').toLowerCase();
    const isCorrect = userInput === currentWord.word;

    setResult(isCorrect? 'correct' : 'wrong');
    sessionResultsRef.current = [...sessionResults, isCorrect];
    setSessionResults(sessionResultsRef.current);

    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      if (user) {
        await updateUserProgress(user.id, currentWord.id, isCorrect);
          // 更新最新学习进度
          try {
            // 先检查记录是否存在 - 使用user_id作为主键
            const { data: existingProgress, error: checkError } = await supabase
              .from('user_progress_new')
              .select('user_id')
              .eq('user_id', user.id);

            if (checkError) {
              console.error('检查进度记录错误:', checkError);
              throw checkError;
            }
            
            if (existingProgress && existingProgress.length > 0) {
              // 如果记录存在，使用update
              const { error: updateError } = await supabase
                .from('user_progress_new')
                .update({
                  last_word_id: words[words.length - 1].id,
                })
                .eq('user_id', user.id);
                
              if (updateError) {
                console.error('更新进度错误:', updateError);
                throw updateError;
              }
            } else {
              // 如果记录不存在，使用insert
              const { error: insertError } = await supabase
                .from('user_progress_new')
                .insert({
                  user_id: user.id,
                  last_word_id: words[words.length - 1].id,
                  updated_at: new Date().toISOString()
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
    } catch (error) {
      console.error('User error:', error);
      message.error('用户验证失败');
    }
    if (result === "correct" && currentWordIndex === words.length - 1) {
      completeSession();
    }
  };

  // 跳转到指定单词
  const goToWord = (index: number) => {
    setCurrentWordIndex(index);
    speakWord(words[index].word);
  };

  // 更新每日学习记录
  const updateDailyStudy = async (userId: string, wordCount: number) => {
    try {
      const today = new Date().toISOString().split('T')[0]; // 获取当前日期，格式：YYYY-MM-DD

      // 先检查今天是否已有记录
      const { data: existingRecord, error: checkError } = await supabase
        .from('daily_study')
        .select('*')
        .eq('user_id', userId)
        .eq('study_date', today)
        .single();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 表示没有找到记录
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
  };

  // 完成整个练习
  const completeSession = async () => {
    if (!startTime) return;

    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      const sessionData: Session = {
        user_id: user?.id || 'anonymous',
        words: words.map(w => w.word),
        results: sessionResultsRef.current,
        start_time: startTime.toISOString(),
        end_time: new Date().toISOString()
      };

      const { error: insertError } = await supabase
        .from('sessions')
        .insert([sessionData]);

      if (insertError) throw insertError;
      const start = new Date(sessionData.start_time);
      const end = new Date(sessionData.end_time);
      const duringtime = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
      const { error: rpcError } = await supabase.rpc('update_study_time', {
        p_user_id: user?.id,
        p_minutes: duringtime,
        p_words: words.length
      });

      if (rpcError) throw rpcError;

      // 更新每日学习记录
      if (user?.id) {
        await updateDailyStudy(user.id, words.length);
        
        // 更新用户学习记录
        const today = new Date().toISOString().split('T')[0];
        
        // 先检查今天是否已有记录
        const { data: existingRecord, error: checkError } = await supabase
          .from('user_learning_records')
          .select('*')
          .eq('user_id', user.id)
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
              activity: existingRecord.activity + words.length,
            })
            .eq('id', existingRecord.id);

          if (updateError) throw updateError;
        } else {
          // 如果今天没有记录，创建新记录
          const { error: insertError } = await supabase
            .from('user_learning_records')
            .insert([{
              user_id: user.id,
              module_type: 'vocabulary',
              activity: words.length,
              finish_date: today,
            }]);

          if (insertError) throw insertError;
        }
      }

      message.success('练习完成！');
      navigate("/welcome");
    } catch (error) {
      console.error('Session error:', error);
      message.error('保存练习记录失败');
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
        await updateUserProgress(user.id, currentWord.id, false);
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

  // 渲染输入字母
  const renderInputLetters = () => {
    if (!words[currentWordIndex]) return null;

    const targetWord = words[currentWordIndex].word.toUpperCase();
    return inputLetters.map((letter, index) => {
      const isCorrect = letter === targetWord[index];
      const showResult = result !== null;

      return (
        <div
          key={index}
          style={{
            fontSize: 48,
            margin: '0 8px',
            padding: '8px 16px',
            borderBottom: `4px solid ${
              showResult
               ? isCorrect? '#52c41a' : '#ff4d4f'
                : '#1890ff'
            }`,
            color: showResult
             ? isCorrect? '#52c41a' : '#ff4d4f'
              : '#1890ff',
            fontWeight: 600,
            transition: 'all 0.3s',
            opacity: showResult && !isCorrect? 0.6 : 1
          }}
        >
          {letter}
        </div>
      );
    });
  };

  // 渲染结果信息
  const renderResultMessage = () => {
    if (!result) return null;

    return (
      <div style={{ marginTop: 24 }}>
        <Title level={4} style={{ color: result === 'correct'? '#52c41a' : '#ff4d4f' }}>
          {result === 'correct'
           ? '正确！🎉'
            : `正确答案：${words[currentWordIndex].word}`}
        </Title>
        {result === 'wrong' && (
          <Text type="secondary" style={{ fontSize: 16 }}>
            已尝试次数：{sessionResults.filter(r =>!r).length + 1}
          </Text>
        )}
      </div>
    );
  };

  // 渲染单词额外信息
  const renderWordInfo = () => {
    if (result === 'correct') {
      const currentWord = words[currentWordIndex];
      return (
        <div style={{ marginTop: 24 }}>
          <Title level={5}>释义：{currentWord.definition}</Title>
          <Title level={5}>读音：{currentWord.phonetic}</Title>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Title level={5}>例句：{currentWord.examples}</Title>
            <Button
              icon={<SoundOutlined />}
              onClick={() => speakWord(currentWord.examples)}
              style={{ marginLeft: 10 }}
              size="small"
            />
          </div>
        </div>
      );
    }
    return null;
  };

  // 获取错题本数据
  const fetchErrorWords = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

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

      setErrorWords(formattedErrorWords);
    } catch (error) {
      console.error('获取错题本失败:', error);
      message.error('获取错题本失败');
    }
  };

  // 在组件加载时获取错题本数据
  useEffect(() => {
    fetchErrorWords();
  }, []);

  if (isLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        padding: 24,
        background: '#f0f2f5',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}>
        <Skeleton active paragraph={{ rows: 10 }} style={{ width: '100%', maxWidth: 800 }} />
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      padding: 24,
      background: '#f0f2f5',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }}>
      <Card
        style={{
          width: '100%',
          maxWidth: 800,
          borderRadius: 16,
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          position: 'relative'
        }}
        bodyStyle={{ padding: 24 }}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={4} style={{ margin: 0 }}>单词拼写</Title>
            <Select
              style={{ width: 200 }}
              placeholder="选择单词表"
              value={selectedWordList}
              onChange={setSelectedWordList}
              options={wordLists.map(list => ({
                label: list.name,
                value: list.id,
                title: list.description
              }))}
            />
          </div>
        }
      >
        {/* 错题本弹窗 */}
        <Modal
          title="错题本"
          open={isErrorBookVisible}
          onCancel={() => setIsErrorBookVisible(false)}
          width={800}
          footer={null}
        >
          <List
            dataSource={errorWords}
            renderItem={(item) => (
              <List.Item>
                <Card style={{ width: '100%' }}>
                  <Space direction="vertical" style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Title level={4}>{item.word}</Title>
                      <Text type="secondary">错误次数: {item.attempts}</Text>
                    </div>
                    <Text type="secondary">音标: {item.phonetic}</Text>
                    <Text>释义: {item.definition}</Text>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text type="secondary">
                        最后练习: {new Date(item.last_practiced).toLocaleDateString()}
                      </Text>
                      <Space>
                        <Button
                          icon={<SoundOutlined />}
                          onClick={() => speakWord(item.word)}
                        >
                          发音
                        </Button>
                        <Button
                          type="primary"
                          onClick={() => {
                            const wordIndex = words.findIndex(w => w.word === item.word);
                            if (wordIndex !== -1) {
                              goToWord(wordIndex);
                              setIsErrorBookVisible(false);
                            }
                          }}
                        >
                          练习
                        </Button>
                      </Space>
                    </div>
                  </Space>
                </Card>
              </List.Item>
            )}
          />
        </Modal>

        {/* 进度条 */}
        <div style={{ marginBottom: 32 }}>
          <Progress
            percent={Math.round((currentWordIndex + 1) / words.length * 100)}
            status="active"
            strokeColor={{ from: '#1890ff', to: '#52c41a' }}
            format={() => `${currentWordIndex + 1}/${words.length}`}
          />
          <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
            正确率：{Math.round((sessionResults.filter(r => r).length / (sessionResults.length || 1)) * 100)}%
          </Text>
        </div>

        {/* 字母输入显示区 */}
        <div style={{
          minHeight: 160,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          margin: '32px 0',
          backgroundColor: '#fafafa',
          borderRadius: 12,
          padding: 24
        }}>
          <div style={{ display: 'flex', flexWrap: 'wrap' }}>
            {renderInputLetters()}
          </div>
        </div>

        {/* 结果反馈 */}
        {renderResultMessage()}

        {/* 单词额外信息 */}
        {renderWordInfo()}

        {/* 控制按钮区 */}
        <Row gutter={16} justify="center">
          <Col>
            <Button
              icon={<LeftOutlined />}
              onClick={() => goToWord(currentWordIndex - 1)}
              disabled={currentWordIndex === 0}
              shape="round"
              size="large"
            >
              上一个
            </Button>
          </Col>

          <Col>
            <Button
              icon={<SoundOutlined />}
              onClick={() => speakWord(words[currentWordIndex].word)}
              type="primary"
              shape="round"
              size="large"
            >
              重复发音
            </Button>
          </Col>

          <Col>
            <Button
              icon={<RightOutlined />}
              onClick={() => {
                if (currentWordIndex < words.length - 1) {
                  goToWord(currentWordIndex + 1);
                  setInputLetters([]);
                  setResult(null);
                } else {
                  completeSession();
                }
              }}
              disabled={!result || currentWordIndex >= words.length - 1}
              shape="round"
              size="large"
            >
              下一个
            </Button>
          </Col>

          <Col>
            <Button
              icon={<CloseCircleOutlined />}
              onClick={handleSkip}
              danger
              shape="round"
              size="large"
            >
              跳过
            </Button>
          </Col>

          <Col>
            <Button
              type="primary"
              onClick={() => setIsErrorBookVisible(true)}
              shape="round"
              size="large"
            >
              错题本
            </Button>
          </Col>
        </Row>

        {/* 操作提示 */}
        <div style={{
          marginTop: 24,
          padding: 16,
          backgroundColor: '#f6f6f6',
          borderRadius: 8,
          textAlign: 'center'
        }}>
          <Space direction="vertical">
            <Text type="secondary">
              ← 退格删除 &nbsp;&nbsp; Enter 提交答案
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              提示：直接使用键盘输入字母
            </Text>
          </Space>
        </div>
      </Card>
    </div>
  );
};

export default WordSpelling;
