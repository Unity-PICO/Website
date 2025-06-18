import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Button, Radio, Checkbox, Tabs, Spin, message, Segmented, Input,
  Drawer, Typography, Space, Tag, Progress, Tooltip, Modal
} from 'antd';
import {
  ClockCircleOutlined, EditOutlined, HighlightOutlined,
  FullscreenOutlined, FullscreenExitOutlined, BookOutlined
} from '@ant-design/icons';
import type { TabsProps } from 'antd';
import { useParams } from 'react-router-dom';
import supabase from '@/supabaseClient';
import { getBeijingToday, getBeijingTimestamp } from '../../utils/dateUtils';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface ReadingArticle {
  id: string;
  title: string;
  content: string;
  difficulty_level: number;
  image_path: string;
}

interface ReadingQuestion {
  id: string;
  question_type: string;
  question_text: string;
  options: string[];
  correct_answers: { values: string[] };
  paragraph_ref: number;
  question_order: number;
  image_path: string;
}

const TestPage: React.FC = () => {
  const {groupId} = useParams<{ groupId: string }>();
  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<ReadingArticle[]>([]);
  const [questionsMap, setQuestionsMap] = useState<{ [key: string]: ReadingQuestion[] }>({});
  const [userAnswers, setUserAnswers] = useState<{ [articleId: string]: { [questionId: string]: string | string[] } }>({});
  const [activeArticleId, setActiveArticleId] = useState<string>();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  
  // 新增状态
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [highlights, setHighlights] = useState<{[articleId: string]: {text: string, id: string}[]}>({});
  const [isHighlighting, setIsHighlighting] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLDivElement>(null);


  // 计时器
  useEffect(() => {
    if (startTime) {
      const timer = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime.getTime()) / 1000));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [startTime]);

  // 全屏功能
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // 获取组内文章和题目
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 获取组内文章
        const {data: groupArticles} = await supabase
          .from('article_group_members')
          .select('article_id')
          .eq('group_id', groupId)

        if (!groupArticles) return;

        // 获取文章详细信息
        const articleIds = groupArticles.map(a => a.article_id);
        const {data: articlesData} = await supabase
          .from('reading_articles')
          .select('id, title, content, difficulty_level, image_path')
          .in('id', articleIds);

        if (articlesData) {
          setArticles(articlesData);
          setActiveArticleId(articlesData[0]?.id);
        }

        // 批量获取所有题目
        const {data: questionsData} = await supabase
          .from('reading_questions')
          .select('id, article_id, question_type, question_text, options, correct_answers, paragraph_ref, question_order, image_path')
          .in('article_id', articleIds);

        // 按文章ID分组题目
        if (questionsData) {
          const map = questionsData.reduce((acc, q) => {
            acc[q.article_id] = [...(acc[q.article_id] || []), q];
            return acc;
          }, {} as { [key: string]: ReadingQuestion[] });
          setQuestionsMap(map);
        }
        
        // 开始计时
        setStartTime(new Date());
      } catch (error) {
        message.error('数据加载失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [groupId]);

  // 时间格式化
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 全屏切换
  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await containerRef.current?.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  };

  // 划线标记功能
  const handleTextSelection = () => {
    if (!isHighlighting || !activeArticleId) return;
    
    const selection = window.getSelection();
    if (selection && selection.toString().trim() && selection.rangeCount > 0) {
      const selectedText = selection.toString().trim();
      const range = selection.getRangeAt(0);
      const highlightId = Date.now().toString();
      
      // 创建高亮元素
      const highlightSpan = document.createElement('span');
      highlightSpan.style.backgroundColor = '#fff3cd';
      highlightSpan.style.borderRadius = '2px';
      highlightSpan.style.padding = '1px 2px';
      highlightSpan.setAttribute('data-highlight-id', highlightId);
      highlightSpan.className = 'text-highlight';
      
      try {
        // 包围选中的文本
        range.surroundContents(highlightSpan);
        
        setHighlights(prev => ({
          ...prev,
          [activeArticleId]: [
            ...(prev[activeArticleId] || []),
            { text: selectedText, id: highlightId }
          ]
        }));
        
        selection.removeAllRanges();
        message.success('已添加标记');
      } catch (error) {
        // 如果无法直接包围（比如跨越多个元素），则回退到原来的方式
        setHighlights(prev => ({
          ...prev,
          [activeArticleId]: [
            ...(prev[activeArticleId] || []),
            { text: selectedText, id: highlightId }
          ]
        }));
        
        selection.removeAllRanges();
        message.success('已添加标记（显示在底部）');
      }
    }
  };
  
  // 清除所有高亮
  const clearHighlights = () => {
    if (!activeArticleId) return;
    
    // 移除DOM中的高亮元素
    const highlightElements = articleRef.current?.querySelectorAll('.text-highlight');
    highlightElements?.forEach(element => {
      const parent = element.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(element.textContent || ''), element);
        parent.normalize(); // 合并相邻的文本节点
      }
    });
    
    // 清除状态
    setHighlights(prev => ({
      ...prev,
      [activeArticleId]: []
    }));
    
    message.success('已清除所有标记');
  };

  // 处理答案选择
  const handleAnswer = (questionId: string, value: string | string[]) => {
    if (!activeArticleId) return;

    setUserAnswers(prev => ({
      ...prev,
      [activeArticleId]: {
        ...(prev[activeArticleId] || {}),
        [questionId]: value
      }
    }));
  };

  const getCurrentAnswer = () => {
    if (!activeArticleId || !currentQuestion) return undefined;

    return userAnswers[activeArticleId]?.[currentQuestion.id];
  };

  // 获取当前文章的题目列表
  const currentQuestions = activeArticleId ? questionsMap[activeArticleId] || [] : [];
  const currentQuestion = currentQuestions[currentQuestionIndex];
  const totalQuestions = currentQuestions.length;

  // 文章切换处理
  const handleArticleChange = (articleId: string) => {
    // 清除当前文章的DOM高亮
    const highlightElements = articleRef.current?.querySelectorAll('.text-highlight');
    highlightElements?.forEach(element => {
      const parent = element.parentNode;
      if (parent) {
        parent.replaceChild(document.createTextNode(element.textContent || ''), element);
        parent.normalize();
      }
    });
    
    setActiveArticleId(articleId);
    setCurrentQuestionIndex(0); // 切换文章时重置到第一题
  };

   const getQuestionStatus = (questionId: string) => {
    if (!activeArticleId) return 'unanswered';
    return userAnswers[activeArticleId]?.[questionId] ? 'answered' : 'unanswered';
  };

  // 题目导航处理
  const handleQuestionNavigate = (direction: 'prev' | 'next') => {
    setCurrentQuestionIndex(prev => {
      if (direction === 'prev' && prev > 0) return prev - 1;
      if (direction === 'next' && prev < totalQuestions - 1) return prev + 1;
      return prev;
    });
  };

  const handleSubmit = async () => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const userId = user?.id;
    if (!userId) {
      message.error('用户未登录');
      return;
    }

    const allSubmissions: any[] = [];
    const articlesToUpdateLearningRecord = new Set<string>();

    // 遍历所有已作答的文章
    for (const articleIdStr in userAnswers) {
      if (userAnswers.hasOwnProperty(articleIdStr)) {
        const articleAnswers = userAnswers[articleIdStr];
        const articleQuestions = questionsMap[articleIdStr] || [];

        if (articleQuestions.length === 0) continue; // 如果该文章没有题目，则跳过

        const articleSubmissions = articleQuestions.map(question => {
          const userAnswer = articleAnswers[question.id];
          const correctAnswers = question.correct_answers.values || [];

          // 转换用户答案为标准化格式
          let userResponse: string[];
          if (question.question_type === 'fill_in_blank') {
            userResponse = [userAnswer as string || ''];
          } else if (question.question_type === 'multiple_choice') {
            userResponse = Array.isArray(userAnswer) ? [...userAnswer].sort() : [];
          } else {
            // 单选题
            userResponse = userAnswer ? [userAnswer as string] : [];
          }

          // 转换正确答案为标准化格式
          const correctResponse = Array.isArray(correctAnswers) ? [...correctAnswers].sort() : [];

          return {
            user_id: userId,
            question_id: parseInt(question.id, 10),
            article_id: parseInt(articleIdStr, 10),
            response_data: userAnswer || null,
            is_correct: JSON.stringify(userResponse) === JSON.stringify(correctResponse),
            time_spent: 90, // 示例值，需替换实际计时逻辑
            created_at: getBeijingTimestamp(),
            article_groups: groupId // 假设所有提交都属于当前 groupId
          };
        });
        allSubmissions.push(...articleSubmissions);
        articlesToUpdateLearningRecord.add(articleIdStr); // 记录已提交答案的文章ID，用于更新学习记录
      }
    }

    if (allSubmissions.length === 0) {
      message.info('没有需要提交的答案');
      return;
    }

    // 批量插入数据
    const { error } = await supabase
      .from('user_responses_reading')
      .insert(allSubmissions);

    if (error) throw error;

    // 更新用户学习记录 (基于 groupId，而不是单个 articleId)
    const today = getBeijingToday();

    // 先检查今天是否已有记录
    const { data: existingRecord, error: checkError } = await supabase
      .from('user_learning_records')
      .select('*')
      .eq('user_id', userId)
      .eq('module_type', 'reading')
      .eq('finish_date', today)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116: no rows found
      throw checkError;
    }

    if (existingRecord) {
      // 如果今天已有记录，更新activity，将新的groupid添加到现有记录中
      const existingGroups = existingRecord.activity ? existingRecord.activity.split(',') : [];
      if (groupId && !existingGroups.includes(groupId)) {
        const updatedGroups = [...existingGroups, groupId].join(',');
        const { error: updateError } = await supabase
          .from('user_learning_records')
          .update({ 
            activity: updatedGroups
          })
          .eq('id', existingRecord.id);

        if (updateError) throw updateError;
      }
    } else {
      // 如果今天没有记录，创建新记录
      if (groupId) {
        const { error: insertError } = await supabase
          .from('user_learning_records')
          .insert([{
            user_id: userId,
            module_type: 'reading',
            activity: groupId, // 使用当前的 groupId
            finish_date: today
          }]);
        if (insertError) throw insertError;
      }
    }

    message.success(`成功提交 ${allSubmissions.length} 题答案`);
    setUserAnswers({}); // 清空所有答案
    setStartTime(null); // 停止计时器

  } catch (error) {
    console.error('提交错误:', error);
    message.error('提交失败，请检查控制台');
  }
};

  // 渲染填空题（内联模式）
  const renderFillBlankInline = (question: ReadingQuestion) => {
    const questionParts = question.question_text.split('_______');
    const userAnswer = (userAnswers[activeArticleId!]?.[question.id] as string) || '';
    
    if (questionParts.length === 2) {
      return (
        <div className="fill-blank-inline">
          <span>{questionParts[0]}</span>
          <Input
            value={userAnswer}
            onChange={(e) => handleAnswer(question.id, e.target.value)}
            placeholder="请输入答案"
            style={{ 
              width: 'auto', 
              minWidth: '120px', 
              maxWidth: '200px', 
              display: 'inline-block',
              margin: '0 4px'
            }}
            size="small"
          />
          <span>{questionParts[1]}</span>
        </div>
      );
    } else {
      return (
        <div>
          <div style={{ marginBottom: 8 }}>{question.question_text}</div>
          <Input
            value={userAnswer}
            onChange={(e) => handleAnswer(question.id, e.target.value)}
            placeholder="请输入答案"
            style={{ width: '100%' }}
          />
        </div>
      );
    }
  };

  // 获取当前激活的文章
  const activeArticle = articles.find(article => article.id === activeArticleId);
  const isLastArticle = activeArticleId === articles[articles.length - 1]?.id;
  const isLastQuestionOfArticle = currentQuestionIndex === totalQuestions - 1;

  return (
    <Spin spinning={loading}>
      <div 
        ref={containerRef}
        style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          background: '#f5f5f5'
        }}
      >
        {/* 顶部工具栏 */}
        <div style={{
          height: '60px',
          background: '#fff',
          borderBottom: '1px solid #e8e8e8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
        }}>
          {/* 左侧：文章导航 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <BookOutlined style={{ fontSize: '18px', color: '#1890ff' }} />
            <div style={{ display: 'flex', gap: '8px' }}>
              {articles.map((article, index) => (
                <Button
                  key={article.id}
                  type={activeArticleId === article.id ? 'primary' : 'default'}
                  size="small"
                  onClick={() => handleArticleChange(article.id)}
                >
                  {index + 1}
                </Button>
              ))}
            </div>
          </div>
          
          {/* 右侧：工具按钮 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* 计时器 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ClockCircleOutlined style={{ color: '#1890ff' }} />
              <Text strong style={{ color: '#1890ff' }}>
                {formatTime(elapsedTime)}
              </Text>
            </div>
            
            {/* 笔记按钮 */}
            <Tooltip title="临时笔记">
              <Button
                icon={<EditOutlined />}
                onClick={() => setShowNotes(true)}
                type={notes ? 'primary' : 'default'}
                ghost={!!notes}
              />
            </Tooltip>
            
            {/* 划线标记按钮 */}
             <Tooltip title="划线标记">
               <Button
                 icon={<HighlightOutlined />}
                 onClick={() => setIsHighlighting(!isHighlighting)}
                 type={isHighlighting ? 'primary' : 'default'}
               />
             </Tooltip>
             
             {/* 清除标记按钮 */}
             {highlights[activeArticleId]?.length > 0 && (
               <Tooltip title="清除所有标记">
                 <Button
                   icon={<span style={{ fontSize: '14px' }}>🗑️</span>}
                   onClick={clearHighlights}
                   size="small"
                 />
               </Tooltip>
             )}
            
            {/* 全屏按钮 */}
            <Tooltip title={isFullscreen ? '退出全屏' : '进入全屏'}>
              <Button
                icon={isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                onClick={toggleFullscreen}
              />
            </Tooltip>
          </div>
        </div>

        {/* 主体内容区 - 左右分栏 */}
        <div style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden'
        }}>
          {/* 左侧：文章内容 */}
          <div style={{
            width: '50%',
            background: '#fff',
            borderRight: '1px solid #e8e8e8',
            overflow: 'auto',
            padding: '24px'
          }}>
            {activeArticle && (
              <div 
                ref={articleRef}
                onMouseUp={handleTextSelection}
                style={{
                  maxWidth: '100%',
                  lineHeight: '1.8',
                  fontSize: '16px',
                  color: '#333'
                }}
              >
                <Title level={3} style={{ marginBottom: '24px', color: '#1890ff' }}>
                  {activeArticle.title}
                </Title>
                
                <div style={{ whiteSpace: 'pre-wrap' }}>
                  {activeArticle.content.split('\n').map((paragraph, index) => {
                    if (paragraph.includes('{{image}}') && activeArticle.image_path && activeArticle.image_path !== 'NULL') {
                      const parts = paragraph.split('{{image}}');
                      return (
                        <div key={index} style={{ marginBottom: '24px' }}>
                          {parts[0] && <p style={{ textIndent: '2em', marginBottom: '16px' }}>{parts[0]}</p>}
                          <div style={{ textAlign: 'center', margin: '24px 0' }}>
                            <img
                              src={supabase.storage
                                  .from('readingarticle')
                                  .getPublicUrl(activeArticle.image_path).data.publicUrl}
                              alt="文章配图"
                              style={{ 
                                maxWidth: '100%', 
                                borderRadius: '8px',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                              }}
                            />
                          </div>
                          {parts[1] && <p style={{ textIndent: '2em', marginTop: '16px' }}>{parts[1]}</p>}
                        </div>
                      );
                    } else {
                      return (
                        <p key={index} style={{ 
                          textIndent: '2em', 
                          marginBottom: '16px',
                          userSelect: isHighlighting ? 'text' : 'auto',
                          cursor: isHighlighting ? 'text' : 'default'
                        }}>
                          {paragraph}
                        </p>
                      );
                    }
                  })}
                </div>
                
                {/* 显示划线标记 */}
                {highlights[activeArticleId]?.length > 0 && (
                  <div style={{ marginTop: '32px', padding: '16px', background: '#f9f9f9', borderRadius: '8px' }}>
                    <Title level={5}>标记内容：</Title>
                    {highlights[activeArticleId].map((highlight, index) => (
                      <Tag key={highlight.id} color="blue" style={{ margin: '4px' }}>
                        {highlight.text}
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 右侧：题目作答区 */}
          <div style={{
            width: '50%',
            background: '#fff',
            overflow: 'auto',
            padding: '24px'
          }}>
            {currentQuestions.length > 0 && (
              <div>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  marginBottom: '24px',
                  padding: '16px',
                  background: '#f0f8ff',
                  borderRadius: '8px'
                }}>
                  <Title level={4} style={{ margin: 0 }}>
                    {activeArticle?.title} - 题目作答
                  </Title>
                  <Text type="secondary">
                    共 {currentQuestions.length} 题
                  </Text>
                </div>
                
                {/* 所有题目列表 */}
                <Space direction="vertical" size="large" style={{ width: '100%' }}>
                  {currentQuestions.map((question, index) => {
                    const isAnswered = !!userAnswers[activeArticleId!]?.[question.id];
                    
                    return (
                      <Card
                        key={question.id}
                        size="small"
                        style={{
                          border: isAnswered ? '2px solid #52c41a' : '1px solid #d9d9d9',
                          borderRadius: '8px'
                        }}
                        title={
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Text strong>第 {index + 1} 题</Text>
                            {question.paragraph_ref && (
                              <Tag color="blue">第{question.paragraph_ref}段</Tag>
                            )}
                            {isAnswered && (
                              <Tag color="success">已作答</Tag>
                            )}
                          </div>
                        }
                      >
                        {/* 题目内容 */}
                        <div style={{ marginBottom: '16px' }}>
                          {question.question_text.split('\n').map((paragraph, pIndex) => {
                            if (
                              paragraph.includes('{{image}}') &&
                              question.image_path &&
                              question.image_path !== 'NULL'
                            ) {
                              const parts = paragraph.split('{{image}}');
                              return (
                                <div key={pIndex} style={{ marginBottom: '16px' }}>
                                  {parts[0] && <p>{parts[0]}</p>}
                                  <div style={{ textAlign: 'center', margin: '16px 0' }}>
                                    <img
                                      src={supabase.storage
                                        .from('readingquestion')
                                        .getPublicUrl(question.image_path).data.publicUrl}
                                      alt="题目配图"
                                      style={{ 
                                        maxWidth: '100%', 
                                        maxHeight: '300px',
                                        borderRadius: '4px'
                                      }}
                                    />
                                  </div>
                                  {parts[1] && <p>{parts[1]}</p>}
                                </div>
                              );
                            } else {
                              return <p key={pIndex} style={{ marginBottom: '8px' }}>{paragraph}</p>;
                            }
                          })}
                        </div>
                        
                        {/* 答题区域 */}
                        {question.question_type === 'fill_in_blank' ? (
                          renderFillBlankInline(question)
                        ) : question.question_type === 'multiple_choice' ? (
                          <Checkbox.Group
                            value={(userAnswers[activeArticleId!]?.[question.id] as string[]) || []}
                            onChange={v => handleAnswer(question.id, v)}
                            style={{ width: '100%' }}
                          >
                            <Space direction="vertical" style={{ width: '100%' }}>
                              {question.options.map((option, optIndex) => {
                                const value = String.fromCharCode(65 + optIndex);
                                return (
                                  <Checkbox key={value} value={value} style={{ width: '100%' }}>
                                    {value}. {option}
                                  </Checkbox>
                                );
                              })}
                            </Space>
                          </Checkbox.Group>
                        ) : (
                          <Radio.Group
                            value={(userAnswers[activeArticleId!]?.[question.id] as string) || ''}
                            onChange={e => handleAnswer(question.id, e.target.value)}
                            style={{ width: '100%' }}
                          >
                            <Space direction="vertical" style={{ width: '100%' }}>
                              {question.options.map((option, optIndex) => {
                                const value = String.fromCharCode(65 + optIndex);
                                return (
                                  <Radio key={value} value={value} style={{ width: '100%' }}>
                                    {value}. {option}
                                  </Radio>
                                );
                              })}
                            </Space>
                          </Radio.Group>
                        )}
                      </Card>
                    );
                  })}
                </Space>
                
                {/* 提交按钮 */}
                <div style={{ 
                  marginTop: '32px', 
                  textAlign: 'center',
                  padding: '24px',
                  background: '#f9f9f9',
                  borderRadius: '8px'
                }}>
                  <Button
                    type="primary"
                    size="large"
                    onClick={handleSubmit}
                    style={{ minWidth: '200px', height: '48px', fontSize: '16px' }}
                  >
                    提交所有答案
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
        
        {/* 笔记抽屉 */}
        <Drawer
          title="临时笔记"
          placement="right"
          onClose={() => setShowNotes(false)}
          open={showNotes}
          width={400}
        >
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="在这里记录你的想法和要点..."
            rows={20}
            style={{ resize: 'none' }}
          />
        </Drawer>
      </div>
    </Spin>
  );
};

export default TestPage;
