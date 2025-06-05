import React from 'react';
import { Button, Row, Col, Progress, Card, Typography, Space, Skeleton } from 'antd';
import { SoundOutlined, LeftOutlined, RightOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useWordSpelling } from './useWordSpelling';
import {
  InputLetters,
  ResultMessage,
  WordInfo,
  ErrorBookModal,
  WordListSelector,
  OperationHint
} from './components';

const { Title, Text } = Typography;

const WordSpelling: React.FC = () => {
  const {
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
  } = useWordSpelling();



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
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <Title level={4} style={{ margin: 0 }}>
                {isErrorPracticeMode ? '错题练习' : '单词拼写'}
              </Title>
              {isErrorPracticeMode && (
                <Button 
                  size="small" 
                  onClick={exitErrorPractice}
                  type="link"
                >
                  返回正常练习
                </Button>
              )}
            </div>
            {!isErrorPracticeMode && (
              <WordListSelector 
                wordLists={wordLists}
                selectedWordList={selectedWordList}
                onSelectWordList={setSelectedWordList}
              />
            )}
          </div>
        }
      >
        {/* 错题本弹窗 */}
        <ErrorBookModal 
          visible={isErrorBookVisible}
          onClose={() => {
            setIsErrorBookVisible(false);
            if (isErrorPracticeMode) {
              exitErrorPractice();
            }
          }}
          errorWords={errorWords}
          onSpeak={speakWord}
          onPractice={(word) => {
            startErrorPractice(word);
            setIsErrorBookVisible(false);
          }}
        />

        {/* 进度条 */}
        {!isErrorPracticeMode && (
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
        )}

        {/* 单词显示区域 */}
        <div className="word-display">
          {(isErrorPracticeMode ? errorPracticeWords : words).length > 0 && (
            <>
              <div className="word-info">
                <span className="word-number">
                  {isErrorPracticeMode 
                    ? `1/1` 
                    : `${currentWordIndex + 1}/${words.length}`
                  }
                </span>
                <Button 
                  type="text" 
                  icon={<SoundOutlined />} 
                  onClick={() => speakWord(
                    isErrorPracticeMode 
                      ? errorPracticeWords[0].word 
                      : words[currentWordIndex].word
                  )}
                  className="speak-button"
                />
              </div>
              <div className="word-meaning">
                {isErrorPracticeMode 
                  ? errorPracticeWords[0].meaning 
                  : words[currentWordIndex].meaning
                }
              </div>
            </>
          )}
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
          <InputLetters 
            inputLetters={inputLetters}
            targetWord={
              isErrorPracticeMode 
                ? (errorPracticeWords[0]?.word || '') 
                : (words[currentWordIndex]?.word || '')
            }
            result={result}
          />
        </div>

        {/* 结果反馈 */}
        {((isErrorPracticeMode && errorPracticeWords.length > 0) || (!isErrorPracticeMode && words.length > 0)) && (
          <ResultMessage 
            result={result}
            currentWord={
              isErrorPracticeMode 
                ? errorPracticeWords[0] 
                : words[currentWordIndex]
            }
            sessionResults={sessionResults}
          />
        )}

        {/* 单词额外信息 */}
        {((isErrorPracticeMode && errorPracticeWords.length > 0) || (!isErrorPracticeMode && words.length > 0)) && (
          <WordInfo 
            result={result}
            currentWord={
              isErrorPracticeMode 
                ? errorPracticeWords[0] 
                : words[currentWordIndex]
            }
            onSpeak={speakWord}
          />
        )}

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
        <OperationHint />
      </Card>
    </div>
  );
};

export default WordSpelling;
