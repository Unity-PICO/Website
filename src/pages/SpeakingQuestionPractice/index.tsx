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
  const [speechRecognition, setSpeechRecognition] = useState<any>(null);
  const [recognizedText, setRecognizedText] = useState<string>('');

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
      // 清空之前的录音和识别结果
      setAudioBlob(null);
      setRecognizedText('');
      setEvaluation(null);
      
      // 停止之前的语音识别（如果有的话）
      if (speechRecognition) {
        speechRecognition.stop();
        setSpeechRecognition(null);
      }
      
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
      
      // 同时启动语音识别
      startSpeechRecognition();
    } catch (error) {
      message.error('无法访问麦克风');
    }
  };

  // 停止录音
  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);
    }
    
    // 停止语音识别
    if (speechRecognition) {
      speechRecognition.stop();
      setSpeechRecognition(null);
    }
    
    message.success('录音完成');
  };

  // 开始语音识别（在录音过程中同时进行）
  const startSpeechRecognition = () => {
    // 检查浏览器兼容性
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      message.error('当前浏览器不支持语音识别功能，请使用Chrome浏览器');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.continuous = true; // 改为连续识别
    recognition.interimResults = true; // 显示中间结果
    recognition.lang = 'zh-CN'; // 设置为中文识别
    recognition.maxAlternatives = 1;

    let allFinalTranscript = '';
    
    recognition.onresult = (event) => {
      let interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          allFinalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      
      // 更新识别文本（显示累积的最终结果和当前临时结果）
      const displayText = allFinalTranscript + (interimTranscript ? ` (${interimTranscript})` : '');
      if (displayText.trim()) {
        setRecognizedText(displayText);
        console.log('语音识别结果:', displayText);
      }
    };

    recognition.onerror = (event) => {
      let errorMessage = '语音识别失败';
      switch (event.error) {
        case 'no-speech':
          // 对于no-speech错误，不显示错误信息，因为用户可能只是暂停说话
          console.log('暂时未检测到语音');
          return;
        case 'audio-capture':
          errorMessage = '无法访问麦克风，请检查权限设置';
          break;
        case 'not-allowed':
          errorMessage = '麦克风权限被拒绝，请允许访问麦克风';
          break;
        case 'network':
          errorMessage = '网络错误，语音识别需要网络连接';
          break;
        default:
          errorMessage = `语音识别错误: ${event.error}`;
      }
      message.error(errorMessage);
    };

    recognition.onstart = () => {
      console.log('语音识别开始');
      message.info('语音识别已启动，请开始说话');
    };

    recognition.onend = () => {
      console.log('语音识别结束');
    };

    try {
       recognition.start();
       // 保存识别实例以便后续停止
       setSpeechRecognition(recognition);
     } catch (error) {
       message.error('启动语音识别失败');
     }
  };

  // 提交录音
  const submitRecording = async () => {
    if (!audioBlob || !currentQuestion) return;

    // 检查是否有识别到的文本
    if (!recognizedText || recognizedText.trim() === '') {
      message.error('未检测到语音内容，请重新录音');
      return;
    }

    setLoading(true);
    try {
      message.info('正在评分...');
      
      // 清理识别文本（移除临时结果的括号部分）
      const cleanedText = recognizedText.replace(/\s*\([^)]*\)\s*/g, '').trim();
      
      // 使用用户说的话而不是题目文本
      const evaluation = await uploadSpeakingRecording(
        currentQuestion.id, 
        audioBlob,
        cleanedText // 传递清理后的用户语音文本用于语音评测
      );
      
      setEvaluation(evaluation);
      message.success('评分完成');
    } catch (error) {
      console.error('评分失败:', error);
      message.error(error instanceof Error ? error.message : '评分失败，请重试');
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
                <Paragraph style={{ color: '#1890ff', fontSize: '14px', marginTop: '16px' }}>
                  💡 提示：本功能使用语音识别技术，建议在Chrome浏览器中使用以获得最佳体验。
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

              {recognizedText && (
                <div className={styles.recognitionSection}>
                  <Title level={5}>语音识别结果</Title>
                  <Paragraph className={styles.recognizedText}>
                    "{recognizedText}"
                  </Paragraph>
                </div>
              )}

              {evaluation && (
                <div className={styles.scoreSection}>
                  <div className={styles.scoreHeader}>
                    <Title level={4}>评分结果</Title>
                    <div className={styles.totalScore}>{evaluation.total_score || evaluation.score}</div>
                    <Rate disabled value={(evaluation.total_score || evaluation.score || 0) / 10} />
                  </div>
                  
                  <div className={styles.scoreDetail}>
                    <Title level={5}>详细评分</Title>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>准确度分 (Accuracy Score)</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={(evaluation.accuracy_score || evaluation.accuracy || 0) / 10} />
                        <span className={styles.scoreNumber}>{evaluation.accuracy_score || evaluation.accuracy || 0}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>标准度分 (Standard Score)</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={(evaluation.standard_score || 0) / 10} />
                        <span className={styles.scoreNumber}>{evaluation.standard_score || 0}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>流利度分 (Fluency Score)</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={(evaluation.fluency_score || evaluation.fluency || 0) / 10} />
                        <span className={styles.scoreNumber}>{evaluation.fluency_score || evaluation.fluency || 0}分</span>
                      </div>
                    </div>
                    <div className={styles.scoreItem}>
                      <span className={styles.scoreLabel}>完整度分 (Integrity Score)</span>
                      <div className={styles.scoreValue}>
                        <Rate disabled value={(evaluation.integrity_score || evaluation.completeness || 0) / 10} />
                        <span className={styles.scoreNumber}>{evaluation.integrity_score || evaluation.completeness || 0}分</span>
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