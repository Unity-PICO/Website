import React, { useState, useEffect, useRef } from 'react';
import { useParams, history } from 'umi';
import {
  Button, Typography, Radio, Input, message, Modal, Spin, 
  Space, Tabs, Progress
} from 'antd';
import {
  PlayCircleOutlined, PauseCircleOutlined,
  CheckCircleOutlined, ClockCircleOutlined, ReloadOutlined
} from '@ant-design/icons';
import supabase from '../supabaseClient';
import { getBeijingTimestamp } from '../../utils/dateUtils';
import './style.less';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface ListeningTest {
  id: number;
  test_number: number;
  title: string;
  description: string;
  difficulty: number;
  total_parts: number;
}

interface ListeningPart {
  id: number;
  test_id: number;
  part_number: number;
  title: string;
  description: string;
  audio_path: string;
  duration: number;
  instructions: string;
}

interface ListeningQuestion {
  id: number;
  part_id: number;
  question_number: number;
  question_type: string;
  question_text: string;
  options?: any;
  correct_answer: string;
  points: number;
}



export default () => {
  const { testId } = useParams<{ testId: string }>();
  const [test, setTest] = useState<ListeningTest | null>(null);
  const [parts, setParts] = useState<ListeningPart[]>([]);
  const [questions, setQuestions] = useState<Record<number, ListeningQuestion[]>>({});
  const [currentPart, setCurrentPart] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [testStartTime, setTestStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 计时器
  useEffect(() => {
    if (testStartTime) {
      const timer = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - testStartTime.getTime()) / 1000));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [testStartTime]);

  useEffect(() => {
    if (testId) {
      fetchTestData();
      setTestStartTime(new Date());
    }
  }, [testId]);

  // // 切换听力部分
  // useEffect(() => {
  //   const audio = audioRef.current;
  //   if (!audio) return;

  //   const updateTime = () => setCurrentTime(audio.currentTime);
  //   const updateDuration = () => setDuration(audio.duration);
  //   const handleEnded = () => setIsPlaying(false);

  //   audio.addEventListener('timeupdate', updateTime);
  //   audio.addEventListener('loadedmetadata', updateDuration);
  //   audio.addEventListener('ended', handleEnded);
  //   audio.volume = volume;

  //   return () => {
  //     audio.removeEventListener('timeupdate', updateTime);
  //     audio.removeEventListener('loadedmetadata', updateDuration);
  //     audio.removeEventListener('ended', handleEnded);
  //   };
  // }, [currentPart, volume]);



  const fetchTestData = async () => {
    try {
      // 获取测试信息
      const { data: testData, error: testError } = await supabase
        .from('listening_tests')
        .select('*')
        .eq('id', testId)
        .single();

      if (testError) throw testError;
      setTest(testData);

      // 获取测试部分
      const { data: partsData, error: partsError } = await supabase
        .from('listening_parts')
        .select('*')
        .eq('test_id', testId)
        .order('part_number', { ascending: true });

      if (partsError) throw partsError;
      setParts(partsData || []);

      // 获取所有题目
      const { data: questionsData, error: questionsError } = await supabase
        .from('listening_questions')
        .select('*')
        .in('part_id', (partsData || []).map(p => p.id))
        .order('question_number', { ascending: true });

      if (questionsError) throw questionsError;

      // 按部分组织题目
      const questionsByPart: Record<number, ListeningQuestion[]> = {};
      let total = 0;
      questionsData?.forEach(q => {
        if (!questionsByPart[q.part_id]) {
          questionsByPart[q.part_id] = [];
        }
        
        // 处理options字段，确保multiple_choice题型的options是数组
        let processedQuestion = { ...q };
        if (q.question_type === 'multiple_choice' && q.options) {
          try {
            // 如果options是字符串，解析为对象
            const optionsObj = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
            // 将选项对象转换为数组格式 ["A: 选项1", "B: 选项2", ...]
            if (optionsObj && typeof optionsObj === 'object') {
              processedQuestion.options = Object.entries(optionsObj).map(([key, value]) => `${key}: ${value}`);
            }
          } catch (error) {
            console.error('解析选项失败:', error);
            processedQuestion.options = [];
          }
        }
        
        questionsByPart[q.part_id].push(processedQuestion);
        total++;
      });
      
      setQuestions(questionsByPart);
      setTotalQuestions(total);
    } catch (error: any) {
      message.error('加载测试数据失败: ' + error.message);
      history.back();
    } finally {
      setLoading(false);
    }
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const seekTo = (time: number) => {
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = time;
    }
  };

  // 处理答案输入
  const handleAnswerChange = (questionId: number, value: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  // 跳转到下一部分
  const goToNextPart = () => {
    if (currentPart < parts.length - 1) {
      setCurrentPart(prev => prev + 1);
      setCurrentQuestion(0);
    }
  };

  // 返回上一部分
  const goToPrevPart = () => {
    if (currentPart > 0) {
      setCurrentPart(prev => prev - 1);
      setCurrentQuestion(0);
    }
  };

  // 计算得分
  const calculateScore = () => {
    let correctCount = 0;
    Object.values(questions).flat().forEach(question => {
      const userAnswer = answers[question.id]?.toLowerCase().trim();
      const correctAnswer = question.correct_answer.toLowerCase().trim();
      if (userAnswer === correctAnswer) {
        correctCount += question.points;
      }
    });
    return correctCount;
  };

  // 提交答案
  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('用户未登录');

      const finalScore = calculateScore();
      setScore(finalScore);

      // 保存用户答题记录
      for (const part of parts) {
        const partQuestions = questions[part.id] || [];
        const partAnswers: Record<string, string> = {};
        
        partQuestions.forEach(q => {
          partAnswers[q.id.toString()] = answers[q.id] || '';
        });

        await supabase
          .from('user_listening_attempts')
          .insert({
            user_id: user.id,
            test_id: parseInt(testId!),
            part_id: part.id,
            answers: partAnswers,
            score: finalScore,
            total_questions: totalQuestions,
            completed_at: getBeijingTimestamp()
          });
      }

      setShowResults(true);
      setTestStartTime(null); // 停止计时器
      message.success('听力测试完成！');
    } catch (error: any) {
      message.error('提交失败: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // 格式化时间为 MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 渲染题目
  const renderQuestion = (question: ListeningQuestion) => {
    const userAnswer = answers[question.id] || '';
    
    switch (question.question_type) {
      case 'multiple_choice':
        return (
          <Radio.Group
            value={userAnswer}
            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
            style={{ width: '100%' }}
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              {Array.isArray(question.options) ? question.options.map((option: string, index: number) => {
                // 提取选项的键值，用于答案比较
                const optionKey = option.split(':')[0].trim();
                return (
                  <Radio key={index} value={optionKey} style={{ padding: '8px 0', fontSize: '16px' }}>
                    {option}
                  </Radio>
                );
              }) : null}
            </Space>
          </Radio.Group>
        );
      
      case 'fill_blank':
        // 将题目文本中的 _______ 替换为输入框
        const questionParts = question.question_text.split('_______');
        if (questionParts.length === 2) {
          return (
            <div className="fill-blank-question">
              <span className="question-part">{questionParts[0]}</span>
              <Input
                value={userAnswer}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="请输入答案"
                size="large"
                style={{ width: 'auto', minWidth: '120px', maxWidth: '200px', display: 'inline-block', border: '1px solid #d9d9d9' }}
              />
              <span className="question-part">{questionParts[1]}</span>
            </div>
          );
        } else {
          // 如果没有找到 _______ 分隔符，则显示原来的方式
          return (
            <div>
              <div className="question-text" style={{ marginBottom: 16 }}>{question.question_text}</div>
              <Input
                value={userAnswer}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                placeholder="请输入答案"
                size="large"
                style={{ fontSize: '16px' }}
              />
            </div>
          );
        }
      
      case 'short_answer':
        return (
          <TextArea
            value={userAnswer}
            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
            placeholder="请输入答案"
            rows={4}
            style={{ fontSize: '16px' }}
          />
        );
      
      default:
        return (
          <Input
            value={userAnswer}
            onChange={(e) => handleAnswerChange(question.id, e.target.value)}
            placeholder="请输入答案"
            size="large"
            style={{ fontSize: '16px' }}
          />
        );
    }
  };

  // 加载中
  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50">
        <Spin size="large" tip="加载听力测试中..." />
      </div>
    );
  }

  // 测试不存在
  if (!test || parts.length === 0) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-gray-50">
        <Title level={3}>测试不存在</Title>
        <Button onClick={() => history.back()}>返回</Button>
      </div>
    );
  }

  const currentPartData = parts[currentPart];
  const currentQuestions = questions[currentPartData?.id] || [];
  const currentQuestionData = currentQuestions[currentQuestion];

  return (
    <div 
      ref={containerRef}
      style={{ padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh' }}
    >
      {/* 简化的顶部栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', padding: '10px 0', borderBottom: '1px solid #d9d9d9' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Button onClick={() => history.back()}>
            返回
          </Button>
          <Title level={4} style={{ margin: 0 }}>
            {test.title}
          </Title>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ClockCircleOutlined />
          <span style={{ fontSize: '16px', fontWeight: '500' }}>{formatTime(elapsedTime)}</span>
        </div>
      </div>

      {/* 主要内容区域 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* 简化的音频控制面板 */}
        <div style={{ backgroundColor: 'white', padding: '20px', border: '1px solid #d9d9d9', borderRadius: '4px' }}>
          <div style={{ marginBottom: '16px' }}>
            <Title level={5} style={{ margin: '0 0 8px 0' }}>Part {currentPartData?.part_number}: {currentPartData?.title}</Title>
            <div style={{ color: '#666', fontSize: '14px' }}>{currentPartData?.instructions}</div>
          </div>
          
          <div>
          {/*
            <audio
              ref={audioRef}
              src={supabase.storage
                .from('listening')
                .getPublicUrl(currentPartData?.audio_path).data.publicUrl}
              preload="metadata"
            />
           */}
            <audio
              ref={audioRef}
              src="https://sound.yywz123.com/english96ad/lesson/yasi202/sound/25003eaffdcbabcde.mp3" // 临时音频
              preload="metadata"  
              onLoadedMetadata={() => {    
                const audio = audioRef.current;
                if (!audio) return;
                setDuration(audio.duration);
                audio.addEventListener('timeupdate', () => setCurrentTime(audio.currentTime));
                audio.addEventListener('ended', () => setIsPlaying(false));
                audio.volume = volume;
              }}
            />
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <Button
                onClick={goToPrevPart}
                disabled={currentPart === 0}
              >
                上一部分
              </Button>
              <Button
                type="primary"
                size="large"
                icon={isPlaying ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={togglePlayPause}
              >
                {isPlaying ? '暂停' : '播放'}
              </Button>
              <Button
                onClick={goToNextPart}
                disabled={currentPart === parts.length - 1}
              >
                下一部分
              </Button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '14px', minWidth: '40px' }}>{formatTime(currentTime)}</span>
              <div 
                style={{ 
                  flex: 1, 
                  height: '6px', 
                  backgroundColor: '#f0f0f0', 
                  borderRadius: '3px', 
                  cursor: 'pointer',
                  position: 'relative'
                }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const percent = (e.clientX - rect.left) / rect.width;
                  seekTo(percent * duration);
                }}
              >
                <div 
                  style={{ 
                    width: `${(currentTime / duration) * 100}%`,
                    height: '100%',
                    backgroundColor: '#1890ff',
                    borderRadius: '3px'
                  }}
                />
              </div>
              <span style={{ fontSize: '14px', minWidth: '40px' }}>{formatTime(duration)}</span>
            </div>
          </div>
        </div>

        {/* 简化的题目显示区域 */}
         <div style={{ paddingBottom: '120px' }}>
           {currentQuestions.length > 0 && (
             <div>
               <div style={{ marginBottom: '20px' }}>
                 <Title level={3} style={{ margin: '0 0 8px 0' }}>Part {currentPartData?.part_number}: {currentPartData?.title}</Title>
                 <div style={{ color: '#666', fontSize: '14px' }}>{currentPartData?.description}</div>
               </div>
               
               <div>
                 {currentQuestions.map((question, index) => (
                    <div 
                      key={question.id}
                      id={`question-${question.id}`}
                      style={{ 
                        backgroundColor: 'white', 
                        padding: '20px', 
                        marginBottom: '16px', 
                        border: '1px solid #d9d9d9', 
                        borderRadius: '4px',
                        borderLeft: answers[question.id] ? '4px solid #52c41a' : '4px solid #d9d9d9'
                      }}
                    >
                     <div style={{ marginBottom: '16px' }}>
                        <Title level={4} style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: '600' }}>
                          题目 {question.question_number}:
                          {question.question_type !== 'fill_blank' && ` ${question.question_text}`}
                        </Title>
                        <span style={{ fontSize: '12px', color: '#666', backgroundColor: '#f0f0f0', padding: '2px 8px', borderRadius: '2px' }}>
                          {question.points} 分
                        </span>
                      </div>
                     <div>
                       {renderQuestion(question)}
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           )}
         </div>
      </div>

      {/* 简化的底部导航栏 */}
      <div style={{ 
        position: 'fixed', 
        bottom: 0, 
        left: 0, 
        right: 0, 
        backgroundColor: 'white', 
        borderTop: '1px solid #d9d9d9', 
        padding: '16px 20px',
        zIndex: 1000
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '1200px', margin: '0 auto' }}>
          <Tabs 
             activeKey={currentPart.toString()}
             onChange={(key) => {
               setCurrentPart(parseInt(key));
               setCurrentQuestion(0);
             }}
             size="small"
             items={parts.map((part, partIndex) => {
               const partQuestions = questions[part.id] || [];
               const answeredCount = partQuestions.filter(q => answers[q.id]).length;
               
               return {
                 key: partIndex.toString(),
                 label: `Part ${part.part_number} (${answeredCount}/${partQuestions.length})`,
                 children: (
                   <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '8px 0' }}>
                     {partQuestions.map((question, questionIndex) => {
                       const isAnswered = answers[question.id];
                       
                       return (
                         <Button
                           key={question.id}
                           size="small"
                           type={isAnswered ? 'primary' : 'default'}
                           onClick={() => {
                             // 滚动到对应题目
                             const questionElement = document.getElementById(`question-${question.id}`);
                             if (questionElement) {
                               questionElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                             }
                           }}
                         >
                           {question.question_number}
                         </Button>
                       );
                     })}
                   </div>
                 )
               };
             })}
           />
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ fontSize: '14px', color: '#666' }}>
              进度: {Object.keys(answers).length} / {totalQuestions}
            </div>
            <Progress 
              percent={Math.round((Object.keys(answers).length / totalQuestions) * 100)}
              size="small"
              style={{ width: 120 }}
            />
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={handleSubmit}
              loading={submitting}
            >
              提交答案
            </Button>
          </div>
        </div>
      </div>

      {/* 结果弹窗 */}
      <Modal
        open={showResults}
        title="听力测试完成"
        footer={[
          <Button key="back" onClick={() => history.push('/listening')}>
            返回列表
          </Button>,
          <Button key="retry" type="primary" icon={<ReloadOutlined />} onClick={() => window.location.reload()}>
            重新测试
          </Button>
        ]}
        closable={false}
        centered
      >
        <div style={{ textAlign: 'center', padding: '20px' }}>
          <div style={{ fontSize: '48px', color: '#52c41a', marginBottom: '16px' }}>
            <CheckCircleOutlined />
          </div>
          <Title level={3}>测试完成</Title>
          <div style={{ margin: '20px 0' }}>
            <div style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
              {score} / {totalQuestions}
            </div>
            <div style={{ fontSize: '16px', color: '#666', marginBottom: '4px' }}>
              正确率: {((score / totalQuestions) * 100).toFixed(1)}%
            </div>
            <div style={{ fontSize: '14px', color: '#666' }}>
              用时: {formatTime(elapsedTime)}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};