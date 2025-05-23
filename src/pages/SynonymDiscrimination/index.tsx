import React, { useState, useEffect, useCallback } from 'react';
import { Card, Button, Typography, Space, message, Spin } from 'antd';
import { ProCard, ProDescriptions } from '@ant-design/pro-components';
import { LoadingOutlined } from '@ant-design/icons';
import supabase from '@/supabaseClient';
import { CozeAPI, ChatEventType } from '@coze/api';
import './style.less';

const { Title, Text } = Typography;

const apiClient = new CozeAPI({
  token: 'pat_2zpERMryul7HEZoZ7JeJ5MFNFKxo7WHI1P3nJ8XqapuKH7uVRppL7rCtEfg3StHa',
  baseURL: 'https://api.coze.cn',
  allowPersonalAccessTokenInBrowser: true
});

/**
 * @name wordOption
 * @description 单词选项类型
 * @property {string} word 单词
 * @property {string} phonetic 音标
 * @property {string} part_of_speech 词性
 * @property {string} definition 释义
 * @property {string} examples 例句
 */
type wordOption = {
  word: string;  // 单词
  phonetic: string;  // 音标
  part_of_speech: string;  // 词性
  definition: string;  // 释义
  examples: string;  // 例句
  info: string;  // 额外信息
}

const defaultWordOption: wordOption = {
  "word": "abandon",
  "phonetic": "[əˈbændən]",
  "part_of_speech": "动词",
  "definition": "遗弃；抛弃；放弃；中止；陷入，沉湎于",
  "examples": "The sailors were forced to abandon the burning ship.（水手们被迫放弃燃烧的船只。）",
  "info": ""
};

let word_number = 50;  // 单词数量

/**
 * @name 近义词辨析页面
 * @returns {JSX.Element} 近义词辨析页面组件
 */
const SynonymDiscriminationPage: React.FC = () => {
  const [questionWord, setQuestionWord] = useState<wordOption>(defaultWordOption);  // 存储题目单词
  const [options, setOptions] = useState<wordOption[]>([]);  // 存储选项
  const [correctAnswer, setCorrectAnswer] = useState<string>('abandon');  // 存储正确答案
  const [selectedOption, setSelectedOption] = useState<string | null>(null);  // 存储用户选择的选项
  const [isLoading, setIsLoading] = useState<boolean>(true);  // 加载状态
  const [wordList, setWordList] = useState<string[]>([]); // 存储从数据库获取的单词列表
  const [currentWordIndex, setCurrentWordIndex] = useState<number>(0); // 当前处理的单词索引

  /**
   * @name getRandomWordsFromDB
   * @description 从数据库获取单词列表
   * @description 设置在wordList状态中
   * @returns {Promise<string[]>} 单词列表
   */
  const getRandomWordsFromDB = async () => {
    try {
      const { data, error } = await supabase
        .from('words')
        .select('word')
        .limit(word_number)
      if (error) throw error;
      const words = data.map(item => item.word);
      const shuffledWords = words.sort(() => Math.random() - 0.5);  // 打乱单词顺序
      setWordList(shuffledWords);
      console.log(`获取 ${word_number} 个单词:`, shuffledWords);
    } catch (error) {
      console.error(`从数据库获取 ${word_number} 个单词失败:`, error);
      message.error(`获取 ${word_number} 个单词失败，请稍后重试`);
    }
  };

  /**
   * @name getOptionsFromCoze
   * @description 调用 Coze 平台 AI 获取选项
   * @description 设置 options 状态
   * @description 设置 correctAnswer 状态
   * @description 设置 questionWord 状态
   * @param {string} _question_word 题目单词
   * @returns {Promise<void>}
   */
  const getOptionsFromCoze = async () => {
    try {
      // 读取 Coze 智能体流数据
      const stream = apiClient.chat.stream({
        bot_id: '7506852584914255913',
        user_id: '1', // 可根据实际情况修改
        additional_messages: [
          {
            "content_type": "text",
            "content": wordList[currentWordIndex],
            "role": "user",
            "type": "answer"
          }
        ],
      });

      // 处理 Coze 智能体流数据
      for await (const chatData of stream) {
        switch (chatData.event) {
          case ChatEventType.CONVERSATION_MESSAGE_COMPLETED:
            console.log('Coze 解析成功');
            const responseData = JSON.parse(chatData.data.content);
            setQuestionWord(responseData.original_word);  // 设置题目单词
            setCorrectAnswer(responseData.synonym.word);  // 设置正确答案
            const allOptions = [responseData.synonym, ...responseData.confusing_words];  // 获取所有选项
            const shuffledOptions = allOptions.sort(() => Math.random() - 0.5);  // 随机打乱选项顺序
            setOptions(shuffledOptions);  // 设置选项
            console.log(questionWord);
            console.log(options);
            console.log(correctAnswer);
            return;  // 结束循环
          case ChatEventType.ERROR:
            throw new Error(`Coze 错误: ${chatData.data.code} - ${chatData.data.msg}`);
          default:  // conversation.chat.created/in_progress/delta/done
            break;
        }
      }
    } catch (error) {
      console.error('Coze 处理数据失败:', error);
      message.error('获取选项失败，请稍后重试');
    }
  };

  // 处理下一题
  const handleNextQuestion = async () => {
    setIsLoading(true); // 开始加载，显示加载图标
    setSelectedOption(null);  // 重置用户选择
    try {
      setCurrentWordIndex(prevIndex => {
        const newIndex = (prevIndex + 1) % word_number;
        if (newIndex === 0) getRandomWordsFromDB(); // 重新获取单词列表
        return newIndex;
      });
      await getOptionsFromCoze();  // 等待获取新的题目单词和选项
    } catch (error) {
      console.error('获取下一题失败:', error);
    } finally {
      setIsLoading(false); // 加载完成，隐藏加载图标
    }
  };

  // 页面加载时获取单词列表
  useEffect(() => {
    setIsLoading(true);
    getRandomWordsFromDB().finally(() => {
      setIsLoading(false);
    });
  }, []);

  // 监听 wordList 变化，获取选项
  useEffect(() => {
    if (wordList.length > 0) {
      setIsLoading(true);
      getOptionsFromCoze().finally(() => {
        setIsLoading(false);
      });
    }
  }, [wordList]);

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
  if (!questionWord) {
    return <ProCard>未找到合适的题目单词</ProCard>;
  }

  // 题目单词加载成功时显示题目
  return (
    <div className="synonym-page">
      <ProCard style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* 题目词汇 */}
        <div className="question-word-container">
          <Title level={2} className="question-word">{questionWord.word}</Title>
        </div>
        {/* 仅在用户选择选项后显示原单词解析信息 */}
        {selectedOption !== null && (
          <div className="word-info-container">
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>音标: {questionWord.phonetic}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>词性: {questionWord.part_of_speech}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>释义: {questionWord.definition}</Text>
            <Text style={{ fontSize: 14, display: 'block', marginBottom: 40 }}>例句: {questionWord.examples}</Text>
          </div>
        )}
        <Title level={2} style={{ marginBottom: 200 }}></Title>
        {/* 选项 */}
        <Space
          direction="vertical"
          style={{ width: '100%', alignItems: 'center' }}
          size={20}
        >
          {options.map((option, index) => {
            const isCorrect = option.word === correctAnswer;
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
                  width: 800,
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
                onClick={() => setSelectedOption(option.word)}
                disabled={selectedOption !== null}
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
        <Button
          type="primary"
          className="next-button"
          style={{
            width: 800,
            height: 80,
            fontSize: 24
          }}
          onClick={handleNextQuestion}
          disabled={selectedOption === null || currentWordIndex >= wordList.length}
        >
          {currentWordIndex >= wordList.length ? '已完成所有题目' : '下一题'}
        </Button>
      </ProCard>
    </div>
  );
};

export default SynonymDiscriminationPage;
