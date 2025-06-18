import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Spin, message, Tabs, Tag, Typography, Button, Progress, Space } from 'antd';
import type { TabsProps } from 'antd';
import supabase from '@/supabaseClient';
import {
  SoundOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  ClockCircleOutlined,
  TrophyOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { PageContainer } from '@ant-design/pro-components';

const { Title, Text, Paragraph } = Typography;

interface ListeningTest {
  id: string;
  title: string;
  description: string;
  difficulty: number;
}

interface ListeningPart {
  id: string;
  part_number: number;
  title: string;
  audio_path: string;
  transcript?: string;
  instructions: string;
}

interface ListeningQuestion {
  id: string;
  part_id: string;
  question_number: number;
  question_text: string;
  question_type: string;
  options?: any; // 可能是JSON字符串或对象
  correct_answer: string | string[];
  explanation?: string;
}

interface UserAttempt {
  id: string;
  part_id: string;
  answers: Record<string, any>;
  score: number;
  total_questions: number;
}

interface EnhancedQuestion extends ListeningQuestion {
  userAnswer: string | string[];
  isCorrect: boolean;
  score: number;
}

const ListeningDetailPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const [searchParams] = useSearchParams();
  const timestamp = searchParams.get('time');

  const [loading, setLoading] = useState(true);
  const [testInfo, setTestInfo] = useState<ListeningTest>();
  const [parts, setParts] = useState<ListeningPart[]>([]);
  const [questions, setQuestions] = useState<EnhancedQuestion[]>([]);
  const [attempts, setAttempts] = useState<UserAttempt[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<string, any>>({});
  const [activePartId, setActivePartId] = useState<string>();
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // 获取用户ID
  const [userId, setUserId] = useState<string>();
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUserId(user?.id);
    };
    getUser();
  }, []);

  // 主数据加载
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // 获取听力测试信息
        const { data: testData } = await supabase
          .from('listening_tests')
          .select('*')
          .eq('id', testId)
          .single();
        setTestInfo(testData);

        // 获取用户答题记录
        const { data: attemptsData } = await supabase
          .from('user_listening_attempts')
          .select('part_id, answers, score, total_questions')
          .eq('user_id', userId)
          .eq('test_id', testId)
          .eq('completed_at', timestamp);

        setAttempts(attemptsData || []);
        
        // 合并所有用户答案
        const allAnswers = {};
        attemptsData?.forEach(attempt => {
          if (attempt.answers) {
            Object.assign(allAnswers, attempt.answers);
          }
        });
        setUserAnswers(allAnswers);

        // 获取听力部分
        const { data: partsData } = await supabase
          .from('listening_parts')
          .select('*')
          .eq('test_id', testId)
          .order('part_number');

        setParts(partsData || []);
        if (partsData?.length) {
          setActivePartId(partsData[0].id);
        }

        // 获取相关题目数据
        const partIds = partsData?.map(p => p.id) || [];
        if (partIds.length > 0) {
          const { data: questionsData } = await supabase
            .from('listening_questions')
            .select('*')
            .in('part_id', partIds)
            .order('question_number');

          // 合并用户答案和题目数据
          const enhancedQuestions: EnhancedQuestion[] = (questionsData || []).map(question => {
            const userAnswer = allAnswers[question.id] || '';
            const isCorrect = checkAnswer(userAnswer, question.correct_answer, question.question_type);
            return {
              ...question,
              userAnswer: userAnswer,
              isCorrect: isCorrect,
              score: isCorrect ? (question.points || 1) : 0,
            };
          });

          setQuestions(enhancedQuestions);
        }
      } catch (error) {
        message.error('数据加载失败');
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (userId && testId && timestamp) {
      fetchData();
    }
  }, [userId, testId, timestamp]);

  const getDifficultyColor = (level: number) => {
    switch (level) {
      case 1: return 'green';
      case 2: return 'orange';
      case 3: return 'red';
      default: return 'default';
    }
  };

  const getDifficultyText = (level: number) => {
    switch (level) {
      case 1: return '简单';
      case 2: return '中等';
      case 3: return '困难';
      default: return '未知';
    }
  };

  const checkAnswer = (userAnswer: any, correctAnswer: any, questionType: string): boolean => {
    if (!userAnswer) return false;
    
    if (questionType === 'multiple_choice') {
      return userAnswer.toString().toLowerCase() === correctAnswer.toString().toLowerCase();
    }
    
    if (questionType === 'fill_blank') {
      const userText = userAnswer.toString().toLowerCase().trim();
      const correctText = correctAnswer.toString().toLowerCase().trim();
      return userText === correctText;
    }
    
    if (questionType === 'matching') {
      try {
        const userObj = typeof userAnswer === 'string' ? JSON.parse(userAnswer) : userAnswer;
        const correctObj = typeof correctAnswer === 'string' ? JSON.parse(correctAnswer) : correctAnswer;
        return JSON.stringify(userObj) === JSON.stringify(correctObj);
      } catch {
        return false;
      }
    }
    
    return userAnswer.toString().toLowerCase() === correctAnswer.toString().toLowerCase();
  };

  const handleAudioPlay = (audioPath: string) => {
    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
      setIsPlaying(false);
    }

    // 通过Supabase Storage获取音频文件的公共URL
    const { data } = supabase.storage.from('audio').getPublicUrl(audioPath);
    const audioUrl = data.publicUrl;

    const audio = new Audio(audioUrl);
    audio.addEventListener('ended', () => {
      setIsPlaying(false);
      setCurrentAudio(null);
    });
    
    audio.play().catch(error => {
      console.error('音频播放失败:', error);
      message.error('音频播放失败，请检查音频文件是否存在');
      setIsPlaying(false);
      setCurrentAudio(null);
    });
    setCurrentAudio(audio);
    setIsPlaying(true);
  };

  const handleAudioPause = () => {
    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
      setIsPlaying(false);
    }
  };

  const renderQuestionAnswer = (question: EnhancedQuestion) => {
    const { question_type, options, userAnswer, correct_answer, isCorrect } = question;
    
    if (question_type === 'multiple_choice' && options) {
      // 解析options，可能是JSON字符串或已经是对象
      let parsedOptions;
      try {
        if (typeof options === 'string') {
          parsedOptions = JSON.parse(options);
        } else {
          parsedOptions = options;
        }
      } catch (error) {
        console.error('解析选项失败:', error);
        return <div>选项格式错误</div>;
      }
      
      // 将对象转换为数组格式 [{key: 'A', value: '选项内容'}]
      const optionArray = Object.entries(parsedOptions).map(([key, value]) => ({
        key,
        value: value as string
      }));
      
      return (
        <div className="question-options">
          {optionArray.map((option, index) => {
            const isUserChoice = userAnswer === option.key;
            const isCorrectChoice = correct_answer === option.key;
            
            let className = 'option-item';
            if (isUserChoice && isCorrectChoice) {
              className += ' correct-choice';
            } else if (isUserChoice && !isCorrectChoice) {
              className += ' wrong-choice';
            } else if (isCorrectChoice) {
              className += ' correct-answer';
            }
            
            return (
              <div key={index} className={className}>
                <span className="option-letter">{option.key}.</span>
                <span className="option-text">{option.value}</span>
                {isUserChoice && (
                  <span className="choice-indicator">
                    {isCorrect ? <CheckCircleFilled style={{ color: '#52c41a' }} /> : <CloseCircleFilled style={{ color: '#ff4d4f' }} />}
                  </span>
                )}
                {!isUserChoice && isCorrectChoice && (
                  <span className="correct-indicator">
                    <CheckCircleFilled style={{ color: '#52c41a' }} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      );
    }
    
    // 填空题或其他类型
    return (
      <div className="fill-blank-answer">
        <div className="answer-comparison">
          <div className="user-answer">
            <Text strong>你的答案: </Text>
            <Tag color={isCorrect ? 'success' : 'error'}>
              {Array.isArray(userAnswer) ? userAnswer.join(', ') : userAnswer || '未作答'}
            </Tag>
          </div>
          <div className="correct-answer">
            <Text strong>正确答案: </Text>
            <Tag color="success">
              {Array.isArray(correct_answer) ? correct_answer.join(', ') : correct_answer}
            </Tag>
          </div>
        </div>
      </div>
    );
  };

  const calculatePartStats = (partId: string) => {
    const partQuestions = questions.filter(q => q.part_id === partId);
    const partAttempt = attempts.find(a => a.part_id === partId);
    const correctCount = partQuestions.filter(q => q.isCorrect).length;
    const totalScore = partAttempt?.score || 0;
    const maxScore = partQuestions.length; // 假设每题1分
    
    return {
      total: partQuestions.length,
      correct: correctCount,
      accuracy: partQuestions.length > 0 ? Math.round((correctCount / partQuestions.length) * 100) : 0,
      score: totalScore,
      maxScore: maxScore
    };
  };

  const overallStats = {
    total: attempts.reduce((sum, attempt) => sum + attempt.total_questions, 0),
    correct: questions.filter(q => q.isCorrect).length,
    totalScore: attempts.reduce((sum, attempt) => sum + attempt.score, 0),
    maxScore: questions.length
  };

  const tabItems: TabsProps['items'] = parts.map(part => {
    const stats = calculatePartStats(part.id);
    const partQuestions = questions.filter(q => q.part_id === part.id);
    
    return {
      key: part.id,
      label: (
        <Space>
          <span>Part {part.part_number}</span>
          <Tag color={stats.accuracy >= 80 ? 'success' : stats.accuracy >= 60 ? 'warning' : 'error'}>
            {stats.correct}/{stats.total}
          </Tag>
        </Space>
      ),
      children: (
        <div>
          {/* 简化的部分信息 */}
          <div style={{ backgroundColor: '#fafafa', padding: '16px', marginBottom: '16px', border: '1px solid #e8e8e8', borderRadius: '4px' }}>
            <div style={{ marginBottom: '12px' }}>
              <Title level={5} style={{ margin: '0 0 8px 0' }}>{part.title}</Title>
              <Paragraph style={{ margin: 0, color: '#666' }}>{part.instructions}</Paragraph>
            </div>
            
            {/* 简化的音频播放 */}
            {part.audio_path && (
              <div style={{ marginBottom: '12px' }}>
                <Button
                  type="primary"
                  icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                  onClick={() => isPlaying ? handleAudioPause() : handleAudioPlay(part.audio_path)}
                >
                  {isPlaying ? '暂停音频' : '播放音频'}
                </Button>
              </div>
            )}
            
            {/* 简化的部分统计 */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Tag color="blue">题目数量: {stats.total}</Tag>
              <Tag color="green">正确: {stats.correct}</Tag>
              <Tag color="orange">准确率: {stats.accuracy}%</Tag>
              <Tag color="purple">得分: {stats.score}/{stats.maxScore}</Tag>
            </div>
          </div>
          
          {/* 简化的题目列表 */}
          <div>
            {partQuestions.map((question, index) => (
              <div
                key={question.id}
                style={{ 
                  backgroundColor: 'white', 
                  padding: '16px', 
                  marginBottom: '12px', 
                  border: '1px solid #d9d9d9', 
                  borderRadius: '4px',
                  borderLeft: question.isCorrect ? '4px solid #52c41a' : '4px solid #ff4d4f'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                  <span style={{ fontSize: '16px', fontWeight: '600' }}>第 {question.question_number} 题</span>
                  {question.isCorrect ? (
                    <CheckCircleFilled style={{ color: '#52c41a' }} />
                  ) : (
                    <CloseCircleFilled style={{ color: '#ff4d4f' }} />
                  )}
                  <Tag color={question.isCorrect ? 'success' : 'error'}>
                    {question.score} 分
                  </Tag>
                </div>
                <div>
                  <Paragraph style={{ fontWeight: '600', marginBottom: '12px' }}>{question.question_text}</Paragraph>
                  {renderQuestionAnswer(question)}
                  {question.explanation && (
                    <div style={{ marginTop: '12px', padding: '8px', backgroundColor: '#f9f9f9', borderRadius: '4px' }}>
                      <Text style={{ color: '#666' }}>解析: {question.explanation}</Text>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )
    };
  });

  if (loading) {
    return (
      <PageContainer>
        <div style={{ textAlign: 'center', padding: '50px 0' }}>
          <Spin size="large" tip="加载详情中..." />
        </div>
      </PageContainer>
    );
  }

  return (
    <div style={{ minHeight: '100vh', padding: '20px', backgroundColor: '#f5f5f5' }}>
      {/* 简化的顶部标题栏 */}
      <div style={{ 
        backgroundColor: 'white', 
        padding: '20px', 
        marginBottom: '20px', 
        border: '1px solid #d9d9d9', 
        borderRadius: '4px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <SoundOutlined style={{ fontSize: '20px', color: '#1890ff' }} />
            <Title level={4} style={{ margin: 0 }}>{testInfo?.title || '听力测试详情'}</Title>
            {testInfo && (
              <Tag color={getDifficultyColor(testInfo.difficulty)}>
                {getDifficultyText(testInfo.difficulty)}
              </Tag>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <ClockCircleOutlined />
              <span>完成时间: {dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss')}</span>
            </div>
            <Tag color="gold">
              <TrophyOutlined style={{ marginRight: '4px' }} />
              总分: {overallStats.totalScore}/{overallStats.maxScore}
            </Tag>
            <Tag color="blue">
              准确率: {overallStats.total > 0 ? Math.round((overallStats.correct / overallStats.total) * 100) : 0}%
            </Tag>
          </div>
        </div>
      </div>

      {/* 简化的内容区域 */}
      <div style={{ backgroundColor: 'white', border: '1px solid #d9d9d9', borderRadius: '4px', padding: '20px' }}>
        {/* 简化的整体统计 */}
        <div style={{ marginBottom: '24px', padding: '16px', backgroundColor: '#fafafa', border: '1px solid #e8e8e8', borderRadius: '4px' }}>
          <Title level={5} style={{ margin: '0 0 12px 0' }}>整体表现</Title>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <Progress
              type="circle"
              size={80}
              percent={overallStats.total > 0 ? Math.round((overallStats.correct / overallStats.total) * 100) : 0}
              format={(percent) => `${percent}%`}
            />
            <div style={{ fontSize: '14px' }}>
              <div style={{ marginBottom: '4px' }}>总题数: <Text style={{ fontWeight: '600' }}>{overallStats.total}</Text></div>
              <div style={{ marginBottom: '4px' }}>正确数: <Text style={{ fontWeight: '600', color: '#52c41a' }}>{overallStats.correct}</Text></div>
              <div style={{ marginBottom: '4px' }}>错误数: <Text style={{ fontWeight: '600', color: '#ff4d4f' }}>{overallStats.total - overallStats.correct}</Text></div>
              <div>总得分: <Text style={{ fontWeight: '600' }}>{overallStats.totalScore}/{overallStats.maxScore}</Text></div>
            </div>
          </div>
        </div>
        
        {/* 简化的分部分显示 */}
        <Tabs
          items={tabItems}
          activeKey={activePartId}
          onChange={setActivePartId}
        />
      </div>
    </div>
  );
};

export default ListeningDetailPage;