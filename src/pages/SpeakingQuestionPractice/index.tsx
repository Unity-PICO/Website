import React, { useState, useEffect } from 'react';
import { Card, Button, message, Space, Typography, Rate } from 'antd';
import { AudioOutlined, LoadingOutlined } from '@ant-design/icons';
import { PageContainer } from '@ant-design/pro-components';
import { useModel } from 'umi';
import styles from './index.less';
import { getRandomSpeakingQuestion, SpeakingQuestion, uploadSpeakingRecording, SpeakingEvaluation } from '@/services/speakingQuestion';

const { Title, Paragraph } = Typography;

// 延迟函数
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const SpeakingQuestionPractice: React.FC = () => {
  const [currentQuestion, setCurrentQuestion] = useState<SpeakingQuestion | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  // 获取随机题目
  const fetchRandomQuestion = async () => {
    try {
      const data = await getRandomSpeakingQuestion();
      setCurrentQuestion(data);
    } catch (error) {
      message.error('获取题目失败');
    }
  };

  useEffect(() => {
    fetchRandomQuestion();
  }, []);

  // 开始录音
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudioBlob(blob);
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (error) {
      message.error('无法访问麦克风');
    }
  };

  // 停止录音
  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  // 提交录音
  const submitRecording = async () => {
    if (!audioBlob || !currentQuestion) return;

    setLoading(true);
    try {
      // 添加3秒延迟
      await delay(3000);
      const result = await uploadSpeakingRecording(currentQuestion.id, audioBlob);
      setEvaluation(result);
      message.success('评分完成');
    } catch (error) {
      message.error('提交失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer>
      <Card>
        {currentQuestion ? (
          <>
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
              <div>
                <Title level={4}>题目信息</Title>
                <Paragraph>
                  <strong>Part：</strong> {currentQuestion.part}
                </Paragraph>
                <Paragraph>
                  <strong>主题：</strong> {currentQuestion.topic}
                </Paragraph>
                <Paragraph>
                  <strong>问题：</strong> {currentQuestion.question}
                </Paragraph>
                <Paragraph>
                  <strong>出现频率：</strong>
                  <Rate disabled defaultValue={currentQuestion.difficulty} />
                </Paragraph>
                <Paragraph>
                  <strong>标签：</strong> {currentQuestion.tags.join(', ')}
                </Paragraph>
              </div>

              <div className={styles.recordingSection}>
                <Button
                  type="primary"
                  icon={isRecording ? <LoadingOutlined /> : <AudioOutlined />}
                  onClick={isRecording ? stopRecording : startRecording}
                  danger={isRecording}
                >
                  {isRecording ? '停止录音' : '开始录音'}
                </Button>

                {audioBlob && (
                  <Button
                    type="primary"
                    onClick={submitRecording}
                    loading={loading}
                    style={{ marginLeft: 16 }}
                  >
                    提交录音
                  </Button>
                )}
              </div>

              {evaluation && (
                <div className={styles.scoreSection}>
                  <div className={styles.scoreHeader}>
                    <Title level={4}>评分结果</Title>
                    <div className={styles.totalScore}>{evaluation.score}</div>
                    <Rate disabled value={evaluation.score / 20} />
                  </div>
                  
                  <div className={styles.scoreDetail}>
                    <Title level={5}>详细评分</Title>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>准确度</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={evaluation.accuracy / 20} />
                        <span className={styles.scoreNumber}>{evaluation.accuracy}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>流畅度</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={evaluation.fluency / 20} />
                        <span className={styles.scoreNumber}>{evaluation.fluency}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>完整度</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={evaluation.completeness / 20} />
                        <span className={styles.scoreNumber}>{evaluation.completeness}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>思路合理性</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={evaluation.expansion / 20} />
                        <span className={styles.scoreNumber}>{evaluation.expansion}分</span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.feedbackSection}>
                    <Title level={5}>反馈意见</Title>
                    <div className={styles.feedbackContent}>
                      {evaluation.feedback.split('\n').map((item, index) => {
                        const [title, content] = item.split('】');
                        return (
                          <div key={index} className={styles.feedbackItem}>
                            <div className={styles.feedbackTitle}>{title.replace('【', '')}</div>
                            <div className={styles.feedbackText}>{content}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </Space>
          </>
        ) : (
          <div>加载中...</div>
        )}
      </Card>
    </PageContainer>
  );
};

export default SpeakingQuestionPractice; 