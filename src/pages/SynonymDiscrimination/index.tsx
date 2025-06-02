import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Button, Col, Typography, message, Row, Space, Spin } from 'antd';
import { ProCard } from '@ant-design/pro-components';
import { LoadingOutlined, QuestionCircleOutlined, SoundOutlined, RightOutlined } from '@ant-design/icons';
import supabase from '@/supabaseClient';
import { CozeAPI, ChatEventType, RoleType } from '@coze/api';
import axios from 'axios';
import './style.less';

const { Title, Text } = Typography;

const apiClient = new CozeAPI({
  token: 'pat_2zpERMryul7HEZoZ7JeJ5MFNFKxo7WHI1P3nJ8XqapuKH7uVRppL7rCtEfg3StHa',
  baseURL: 'https://api.coze.cn',
  allowPersonalAccessTokenInBrowser: true
});

// TODO: 修改问题单词类型
/**
 * @name questionWord
 * @description 题目单词类型
 * @property {string} word 单词
 * @property {string} phonetic 音标
 * @property {string} part_of_speech 词性
 * @property {string} definition 释义
 * @property {string} examples 例句
 */
type questionWord = {
  word: string;  // 单词
  phonetic: string;  // 音标
  part_of_speech: string;  // 词性
  definition: string;  // 释义
  examples: string;  // 例句
}

const defaultQuestionWord: questionWord = {
  word: '---',
  phonetic: '',
  part_of_speech: '',
  definition: '',
  examples: ''
}

/**
 * @name wordOption
 * @description 单词选项类型
 * @property {string} word 单词
 * @property {string} phonetic 音标
 * @property {string} definition 释义
 */
type wordOption = {
  word: string;  // 单词
  phonetic: string;  // 音标
  definition: string;  // 释义
}

let word_number = 50;  // 单词数量
let user_id: string | undefined = undefined;  // 用户ID
let word_list: string[] = []; // 存储从数据库获取的单词列表
let currentWordIndex = 0; // 当前处理的单词索引
let question_word: string = defaultQuestionWord.word;  // 存储题目单词
let question_word_info: questionWord = defaultQuestionWord;  // 存储题目单词信息
let option_words: string[] = []  // 存储选项单词
let correct_word: string | null = null;  // 存储正确答案
let options: wordOption[] = [];  // 存储选项

/**
 * @name 近义词辨析页面
 * @returns {JSX.Element} 近义词辨析页面组件
 */
const SynonymDiscriminationPage: React.FC = () => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);  // 存储用户选择的选项
  const [showHint, setShowHint] = useState<boolean>(false);  // 显示提示
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);  // 加载状态

  // 获取用户 ID
  const fetchUserId = useCallback(async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) {
      console.error('获取用户信息失败:', error);
      message.error('获取用户信息失败，请重新登录');
    } else if (user) {
      user_id = user.id;
    } else {
      console.log('用户未登录');
      message.warning('请先登录再进行近义词辨析');
    }
  }, []);

  /**
   * @name getQuestionWordList
   * @description 从错题本获取单词列表，若数量不足则从 word 表随机补充
   * @description 设置在 wordList 状态中
   * @returns {Promise<string[]>} 单词列表
   */
  const getQuestionWordList = async () => {
    try {
      if (!user_id) {
        console.log('用户 ID 未获取到，请先获取用户 ID');
        return;
      }

      // 从 user_progress 表获取当前用户的错题记录
      const { data: userProgressData, error: userProgressError } = await supabase
        .from('user_progress')
        .select('word_id')
        .eq('user_id', user_id) // 筛选当前用户
        .eq('correct', false)
        .order('attempts', { ascending: false }) // 按尝试次数降序排列
        // .order('last_practiced', { ascending: false }) // 按最后一次尝试时间降序排列
        .limit(word_number);

      if (userProgressError) throw userProgressError;

      // 提取 word_id
      const wordIdsFromUserProgress = userProgressData.map(item => item.word_id);

      // 从 words 表获取对应的单词
      const { data: wordsData, error: wordsError } = await supabase
        .from('words')
        .select('word')
        .in('id', wordIdsFromUserProgress);

      if (wordsError) throw wordsError;

      // 提取单词
      let words = wordsData.map(item => item.word);

      // 检查单词数量是否足够
      const remainingWordsNeeded = word_number - words.length;
      if (remainingWordsNeeded > 0) {
        // 从 words 表随机获取剩余所需的单词
        const { data: randomWordsData, error: randomWordsError } = await supabase
          .from('words')
          .select('word')
          .not('id', 'in', `(${wordIdsFromUserProgress.join(',')})`)
          // .order('RANDOM()') // 随机排序
          .limit(remainingWordsNeeded);

        if (randomWordsError) throw randomWordsError;

        // 提取随机单词
        const randomWords = randomWordsData.map(item => item.word);
        words = [...words, ...randomWords];
      }

      // 打乱单词顺序
      word_list = words.sort(() => Math.random() - 0.5);
      console.log(`getQuestionWordList() 成功获取 ${word_number} 个单词:`, word_list);
    } catch (error) {
      console.error(`从数据库获取 ${word_number} 个单词失败:`, error);
      message.error(`获取 ${word_number} 个单词失败，请稍后重试`);
    }
  };

  /**
   * @name getOptionWords
   * @description 获取选项单词(从 Coze 智能体获取)
   * @description 设置 optionWords 状态
   */
  const getOptionWords = async () => {
    if (!user_id) {
      console.log('用户 ID 未获取到，请先获取用户 ID');
      return;
    }

    try {
      // 读取 Coze 智能体流数据
      const stream = apiClient.chat.stream({
        bot_id: '7508274985274933259',
        user_id: user_id, // 可根据实际情况修改
        additional_messages: [
          {
            "content_type": "text",
            "content": word_list[currentWordIndex],
            "role": RoleType.User,
            "type": "answer"
          }
        ],
      });

      // 处理 Coze 智能体流数据
      for await (const chatData of stream) {
        switch (chatData.event) {
          case ChatEventType.CONVERSATION_MESSAGE_COMPLETED:
            // 检测内容是否包含中文
            if (/[\u4e00-\u9fa5]/.test(chatData.data.content)) {
              console.log('Coze 返回内容包含中文，跳过本次循环');
              continue;
            }
            const responseData: string[] = chatData.data.content.split('|');
            if (responseData.length < 3) throw new Error('Coze 解析失败，返回的数据格式不正确');
            question_word = responseData[0];  // 设置题目单词
            correct_word = responseData[1];  // 设置正确答案
            option_words = responseData.slice(1).sort(() => Math.random() - 0.5);  // 设置选项单词
            console.log('Coze 解析近义词易混词成功:', { question_word, correct_word, option_words });
            return;  // 结束循环
          case ChatEventType.ERROR:
            throw new Error(`Coze 错误: ${chatData.data.code} - ${chatData.data.msg}`);
          default:  // conversation.chat.created/in_progress/delta/done
            break;
        }
      }
    }
    catch (error) {
      console.error('获取选项单词失败:', error);
      message.error('获取选项单词失败，请稍后重试');
    }
  };

  /**
   * @name getOptions
   * @description 获取选项
   * @description 设置 options 状态
   */
  const getOptions = async () => {
    try {
      if (!question_word || !option_words) {
        console.log('题目单词或选项单词未获取到，请先获取相关数据');
        return;
      }

      // 获取题目单词信息
      const { data: questionData, error: questionError } = await supabase
      .from('words')
      .select('word, phonetic, part_of_speech, definition, examples')
      .eq('word', question_word)
      .limit(1)
      if (questionError) throw questionError;
      if (!questionData) console.log(`从 words 表中未找到 ${question_word} 的信息`);
      else{
        question_word_info = {
          word: questionData[0].word,
          phonetic: questionData[0].phonetic,
          part_of_speech: questionData[0].part_of_speech,
          definition: questionData[0].definition,
          examples: questionData[0].examples
        };
        console.log(`从 words 表中找到 ${question_word} 的信息`);
      }

      // 获取选项
      const newOptions: wordOption[] = [];

      for (const word of option_words) {
        /**
         * 步骤 1: 尝试从 dictionary 表查找单词
         * @description 如果找到，则直接使用该单词的 phonetic 和 definition
         * @description 如果未找到，则继续下一步
         */
        let { data: dictionaryData, error: dictionaryError } = await supabase
          .from('dictionary')
          .select('word, phonetic, definition')
          .eq('word', word)
          .maybeSingle();

        if (!dictionaryError && dictionaryData) {
          newOptions.push({
            word: dictionaryData.word,
            phonetic: dictionaryData.phonetic,
            definition: dictionaryData.definition
          });
          console.log(`从 dictionary 表中找到 ${word} 的信息`);
          continue;
        } else{
          console.log(`从 dictionary 表中未找到 ${word} 的信息`);
        }

        /**
         * 步骤 2: 尝试从 word_cache 表查找单词
         * @description 如果找到，则直接使用该单词的 phonetic 和 definition
         * @description 如果未找到，则继续下一步
         */
        let { data: cacheData, error: cacheError } = await supabase
          .from('word_cache')
          .select('word, phonetic, definition')
          .eq('word', word)
          .maybeSingle();

        if (!cacheError && cacheData) {
          newOptions.push({
            word: cacheData.word,
            phonetic: cacheData.phonetic,
            definition: cacheData.definition
          });
          console.log(`从 word_cache 表中找到 ${word} 的信息`);
          continue;
        } else{
          console.log(`从 word_cache 表中未找到 ${word} 的信息`);
        }

        /**
         * 步骤 3: 调用 Coze 平台 AI 获取单词信息
         * @description 如果成功获取到单词信息，则存入 word_cache 表
         * @description 如果未成功获取到单词信息，则跳过该单词
         */
        const stream = apiClient.chat.stream({
          bot_id: '7506850189765476371',
          user_id: user_id,
          additional_messages: [
            {
              "content_type": "text",
              "content": word,
              "role": RoleType.User,
              "type": "answer"
            }
          ],
        });

        let cozeData: { word: string; phonetic: string; definition: string } | null = null;

        for await (const chatData of stream) {
          switch (chatData.event) {
            case ChatEventType.CONVERSATION_MESSAGE_COMPLETED:
              // 检测内容是否包含中文
              if (/[\u4e00-\u9fa5]/.test(chatData.data.content)) {
                console.log('Coze 返回内容包含中文，跳过本次循环');
                continue;
              }
              const responseData = JSON.parse(chatData.data.content);
              if (responseData.length >= 3) {
                cozeData = {
                  word: responseData.word,
                  phonetic: responseData.phonetic,
                  definition: responseData.definition
                };
              }
              console.log(`Coze 解析成功: ${word}`)
              break;
            case ChatEventType.ERROR:
              throw new Error(`Coze 错误: ${chatData.data.code} - ${chatData.data.msg}`);
            default:
              break;
          }
        }

        if (cozeData) {
          newOptions.push(cozeData);
          // 将数据存入 word_cache 表
          const { error: insertError } = await supabase
            .from('word_cache')
            .insert([cozeData]);

          if (insertError) {
            console.error('存入缓存失败:', insertError);
          }
        }
      }

      options = newOptions;
    } catch (error) {
      console.error('获取选项失败:', error);
      message.error('获取选项失败，请稍后重试');
    }
  };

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

  // 处理下一题
  const handleNextQuestion = async () => {
    setIsLoading(true); // 开始加载，显示加载图标
    setSelectedOption(null);  // 重置用户选择
    setShowHint(false);  // 隐藏提示
    try {
      currentWordIndex = (currentWordIndex + 1) % word_number;
      if (!currentWordIndex) getQuestionWordList(); // 重新获取单词列表
      await getOptionWords();  // 等待获取新的题目单词和选项
      await getOptions();  // 等待获取新的选项
    } catch (error) {
      console.error('获取下一题失败:', error);
    } finally {
      setIsLoading(false); // 加载完成，隐藏加载图标
      await speakWord(question_word);  // 播放题目单词的语音
    }
  }

  useEffect(() => {
    const loadPage = async () => {
      setIsLoading(true);
      try {
        await fetchUserId();  // 获取用户 ID
        await getQuestionWordList();  // 获取单词列表
        await getOptionWords();  // 获取题目单词和选项
        await getOptions();  // 获取选项
      } catch (error) {
        console.error('加载页面失败:', error);
      } finally {
        setIsLoading(false);
        await speakWord(question_word);  // 播放题目单词的语音
      }
    };
    loadPage();
  }, []);

  // 页面加载中显示加载状态
  if (isLoading) {
    return (
      <div className="loading-container">
        <Spin 
          indicator={<LoadingOutlined style={{ fontSize: 48 }} spin />} 
          tip="正在加载题目..."
        />
        <div className="loading-text">
          <Text type="secondary">正在分析单词的近义词和易混淆词...</Text>
        </div>
      </div>
    );
  }

  // 题目单词加载错误时显示提示信息
  if (!question_word) {
    return <ProCard>未找到合适的题目单词</ProCard>;
  }

  // 题目单词加载成功时显示题目
  return (
    <div className="synonym-page">
      <ProCard id = 'hello' style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* 题目词汇 */}
        <div className="question-word-container">
          <Title level={2} className="question-word">{question_word}</Title>
        </div>
        {/* 仅在用户选择选项后显示原单词解析信息 */}
        {selectedOption !== null  || showHint ? (
          <div className="word-info-container">
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>音标: {question_word_info?.phonetic}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>词性: {question_word_info?.part_of_speech}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>释义: {question_word_info.definition}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 40 }}>例句: {question_word_info.examples}</Text>
          </div>):
          <Title level={2} style={{ marginBottom: 200 }}></Title>
        }
        {/* 选项 */}
        <Space
          id = "option-container"
          direction="vertical"
          style={{ width: '100%', alignItems: 'center' }}
          size={20}
        >
          {options.map((option, index) => {
            const isCorrect = option.word === correct_word;
            const isSelected = option.word === selectedOption;
            const backgroundColor = isSelected ? (isCorrect ? '#52c41a' : '#ff4d4f') : '#f0f2f5';
            const color = isSelected ? 'white' : '#333';
            const borderColor = isSelected ? (isCorrect ? '#52c41a' : '#ff4d4f') : '#d9d9d9';
            
            return (
              <Button
                key={option.word}
                className="option-button"
                style={{
                  backgroundColor,
                  color,
                  width: "100%",
                  minHeight: 80,
                  height: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  fontSize: 14,
                  whiteSpace: 'normal',
                  wordWrap: 'break-word',
                  border: `2px solid ${borderColor}`,
                  borderRadius: 8,
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                  transition: 'all 0.3s ease',
                  padding: '16px',
                  animationDelay: `${index * 0.1}s`
                }}
                disabled={selectedOption !== null}
                onClick={() => setSelectedOption(option.word)}
              >
                <Text style={{ fontSize: 24, textAlign: 'center', width: '100%' }}>{option.word}</Text>
                {selectedOption !== null && (
                  <div className="option-details">
                    <Text style={{ fontSize: 14, marginTop: 8, textAlign: 'center', width: '100%' }}>{option.phonetic}</Text>
                    <Text style={{ fontSize: 14, marginTop: 4, textAlign: 'center', width: '100%' }}>{option.definition}</Text>
                  </div>
                )}
              </Button>
            );
          })}
        </Space>
        <br/><br/>
        {/* 控制按钮 */}
        <Row gutter={16} style={{ width: '100%' }}>
          <Col span={8}>
            <Button
              icon={<QuestionCircleOutlined />}
              type="primary"
              className="bottom-button"
              style={{
                width: '100%',
                height: 80,
                fontSize: 24
              }}
              onClick={() => setShowHint(true)}
            >
              提示
            </Button>
          </Col>
          <Col span={8}>
            <Button
              icon={<SoundOutlined />}
              type="primary"
              className="bottom-button"
              style={{
                width: '100%',
                height: 80,
                fontSize: 24
              }}
              onClick={() => speakWord(question_word)}
            >
              朗读
            </Button>
          </Col>
          <Col span={8}>
            <Button
              icon={<RightOutlined />}
              type="primary"
              className="bottom-button"
              style={{
                width: "100%",
                height: 80,
                fontSize: 24
              }}
              onClick={handleNextQuestion}
              disabled={selectedOption === null || currentWordIndex >= word_number}
            >
              {currentWordIndex >= word_number ? '已完成所有题目' : '下一题'}
            </Button>
          </Col>
        </Row>
      </ProCard>
    </div>
  );
};

export default SynonymDiscriminationPage;
