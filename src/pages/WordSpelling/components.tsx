import React from 'react';
import { Button, Typography, Space, Modal, List, Card, Select } from 'antd';
import { SoundOutlined } from '@ant-design/icons';
import { Word, ErrorWord, WordList } from './types';
import { convertToBeijingTime } from '../../utils/dateUtils';

const { Title, Text } = Typography;

interface InputLettersProps {
  inputLetters: string[];
  targetWord: string;
  result: 'correct' | 'wrong' | null;
}

export const InputLetters: React.FC<InputLettersProps> = ({ inputLetters, targetWord, result }) => {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap' }}>
      {inputLetters.map((letter, index) => {
        const isCorrect = letter === targetWord.toUpperCase()[index];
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
                  ? isCorrect ? '#52c41a' : '#ff4d4f'
                  : '#1890ff'
              }`,
              color: showResult
                ? isCorrect ? '#52c41a' : '#ff4d4f'
                : '#1890ff',
              fontWeight: 600,
              transition: 'all 0.3s',
              opacity: showResult && !isCorrect ? 0.6 : 1
            }}
          >
            {letter}
          </div>
        );
      })}
    </div>
  );
};

interface ResultMessageProps {
  result: 'correct' | 'wrong' | null;
  currentWord?: Word;
  sessionResults: boolean[];
}

export const ResultMessage: React.FC<ResultMessageProps> = ({ result, currentWord, sessionResults }) => {
  if (!result || !currentWord) return null;

  return (
    <div style={{ marginTop: 24 }}>
      <Title level={4} style={{ color: result === 'correct' ? '#52c41a' : '#ff4d4f' }}>
        {result === 'correct'
          ? '正确！🎉'
          : `正确答案：${currentWord.word}`}
      </Title>
      {result === 'wrong' && (
        <Text type="secondary" style={{ fontSize: 16 }}>
          已尝试次数：{sessionResults.filter(r => !r).length + 1}
        </Text>
      )}
    </div>
  );
};

interface WordInfoProps {
  result: 'correct' | 'wrong' | null;
  currentWord: Word;
  onSpeak: (text: string) => void;
}

export const WordInfo: React.FC<WordInfoProps> = ({ result, currentWord, onSpeak }) => {
  if (result !== 'correct' || !currentWord) return null;

  return (
    <div style={{ marginTop: 24 }}>
      <Title level={5}>释义：{currentWord.definition}</Title>
      <Title level={5}>读音：{currentWord.phonetic}</Title>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <Title level={5}>例句：{currentWord.examples}</Title>
        <Button
          icon={<SoundOutlined />}
          onClick={() => onSpeak(currentWord.examples)}
          style={{ marginLeft: 10 }}
          size="small"
        />
      </div>
    </div>
  );
};

interface ErrorBookModalProps {
  visible: boolean;
  errorWords: ErrorWord[];
  onClose: () => void;
  onSpeak: (text: string) => void;
  onPractice: (word: string) => void;
}

export const ErrorBookModal: React.FC<ErrorBookModalProps> = ({
  visible,
  errorWords,
  onClose,
  onSpeak,
  onPractice
}) => {
  return (
    <Modal
      title="错题本"
      open={visible}
      onCancel={onClose}
      width={800}
      footer={null}
    >
      {errorWords.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Text type="secondary">暂无错题记录</Text>
        </div>
      ) : (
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
                      最后练习: {convertToBeijingTime(item.last_practiced).split(' ')[0]}
                    </Text>
                    <Space>
                      <Button
                        icon={<SoundOutlined />}
                        onClick={() => onSpeak(item.word)}
                      >
                        发音
                      </Button>
                      <Button
                        type="primary"
                        onClick={() => {
                          onPractice(item.word);
                          onClose();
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
      )}
    </Modal>
  );
};

interface WordListSelectorProps {
  wordLists: WordList[];
  selectedWordList: number | null;
  onChange: (value: number) => void;
}

export const WordListSelector: React.FC<WordListSelectorProps> = ({
  wordLists,
  selectedWordList,
  onChange
}) => {
  return (
    <Select
      style={{ width: 200 }}
      placeholder="选择单词表"
      value={selectedWordList}
      onChange={onChange}
      options={wordLists.map(list => ({
        label: list.name,
        value: list.id,
        title: list.description
      }))}
    />
  );
};

interface OperationHintProps {}

export const OperationHint: React.FC<OperationHintProps> = () => {
  return (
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
  );
};