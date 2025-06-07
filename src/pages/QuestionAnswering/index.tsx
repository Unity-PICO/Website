import React, { useState, useEffect } from'react';
import {Card, Button, Radio, Checkbox, Tabs, Spin, message, Segmented, Input} from 'antd';
import type { TabsProps } from 'antd';
import { useParams } from'react-router-dom';
import supabase from '@/supabaseClient';
import { getBeijingToday, getBeijingTimestamp } from '../../utils/dateUtils';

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
      } catch (error) {
        message.error('数据加载失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [groupId]);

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

  } catch (error) {
    console.error('提交错误:', error);
    message.error('提交失败，请检查控制台');
  }
};

  // 获取当前激活的文章
  const activeArticle = articles.find(article => article.id === activeArticleId);
  const isLastArticle = activeArticleId === articles[articles.length - 1]?.id;
  const isLastQuestionOfArticle = currentQuestionIndex === totalQuestions - 1;

  return (
    <Spin spinning={loading}>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'relative'
      }}>
        {/* 顶部文章切换导航 */}
        <div className="p-4 bg-white border-b">
        <div
          style={{
            overflowX: 'auto',
            whiteSpace: 'nowrap',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          <Segmented
            options={articles.map(article => ({
              label: (
                <span style={{ display: 'inline-block', minWidth: 100 }}>
                  {article.title}
                </span>
              ),
              value: article.id
            }))}
            value={activeArticleId}
            onChange={value => handleArticleChange(value as string)}
            size="large"
            style={{ minWidth: 'max-content' }}
          />
        </div>
      </div>

        {/* 上半部分 - 文章内容区 */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: 24,
          backgroundColor: '#fff'
        }}>
          {activeArticle && (
            <Card
              title="文章内容"
              className="max-w-3xl mx-auto shadow-sm"
              style={{ minHeight: '100%' }}
            >
              <div className="whitespace-pre-wrap text-gray-700 leading-relaxed text-justify">
                {activeArticle.content.split('\n').map((paragraph, index) => {
                  if (paragraph.includes('{{image}}') && activeArticle.image_path && activeArticle.image_path !== 'NULL') {
                    const parts = paragraph.split('{{image}}');
                    return (
                      <div key={index} className="mb-4">
                        {parts[0] && <p className="indent-8">{parts[0]}</p>}
                        {/* 图片块 */}
                        <div className="my-6 flex justify-center">
                          <div className="overflow-hidden rounded-2xl shadow-md border border-gray-200 max-w-3xl w-full">
                            <img
                              src={supabase.storage
                                  .from('readingarticle')
                                  .getPublicUrl(activeArticle.image_path).data.publicUrl}
                              alt="文章配图"
                              className="mt-4 max-w-full rounded-lg"
                            />
                          </div>
                        </div>
                        {parts[1] && <p className="indent-8">{parts[1]}</p>}
                      </div>
                    );
                  } else {
                    return (
                      <p key={index} className="mb-4 indent-8">
                        {paragraph}
                      </p>
                    );
                  }
                })}
              </div>
            </Card>
          )}
        </div>

        {/* 下半部分 - 固定答题区 */}
        <div style={{
          background: '#fff',
          borderTop: '1px solid #e8e8e8',
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.05)',
          position: 'sticky',
          bottom: 0,
          zIndex: 100,
          height: '40vh',
          minHeight: 320
        }}>
          <div className="h-full flex flex-col">
            {/* 题目导航区 */}
            <div className="p-4 max-w-3xl mx-auto flex-1 overflow-y-auto">
              <div
                style={{
                  padding: '16px 24px',
                  maxWidth: '768px',
                  margin: '0 auto',
                  background: '#fff',
                  borderRadius: '12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Button
                  type="primary"
                  ghost
                  onClick={() => handleQuestionNavigate('prev')}
                  disabled={currentQuestionIndex === 0}
                >
                  ⬅ 上一题
                </Button>
                <span
                  style={{
                    fontSize: '16px',
                    color: '#555',
                  }}
                >
                  第 <span style={{ color: '#1890ff' }}>{currentQuestionIndex + 1}</span> / {totalQuestions} 题
                </span>
                <Button
                  type="primary"
                  ghost
                  onClick={() => handleQuestionNavigate('next')}
                  disabled={currentQuestionIndex === totalQuestions - 1}
                >
                  下一题 ➡
                </Button>
              </div>
              {/* 题目内容 */}
              {currentQuestion && (
              <Card
                title={`问题（第${currentQuestion.paragraph_ref}段）`}
                className="shadow-sm"
              >
                <div className="whitespace-pre-wrap text-gray-700 leading-relaxed text-justify">
                  {currentQuestion.question_text.split('\n').map((paragraph, index) => {
                    if (
                      paragraph.includes('{{image}}') &&
                      currentQuestion?.image_path &&
                      currentQuestion.image_path !== 'NULL'
                    ) {
                      const parts = paragraph.split('{{image}}');
                      return (
                        <div key={index} className="mb-8">
                          {parts[0] && <p className="indent-8 mb-4">{parts[0]}</p>}
                          <div className="my-6 flex justify-center">
                            <div className="overflow-hidden rounded-2xl shadow-md border border-gray-200 max-w-3xl w-full">
                              <img
                                src={supabase.storage
                                  .from('readingquestion')
                                  .getPublicUrl(currentQuestion.image_path).data.publicUrl}
                                alt="题目配图"
                                className="w-full object-contain"
                                style={{ maxHeight: 400 }}
                              />
                            </div>
                          </div>
                          {parts[1] && <p className="indent-8 mt-4">{parts[1]}</p>}
                        </div>
                      );
                    } else {
                      return (
                        <p key={index} className="mb-4 indent-8">
                          {paragraph}
                        </p>
                      );
                    }
                  })}
                </div>
                {currentQuestion.question_type === 'fill_in_blank' ? (
                  <Input
                    addonBefore={`${currentQuestion.question_order}.`}
                    placeholder="请输入答案"
                    value={getCurrentAnswer() as string || ''}
                    onChange={e => handleAnswer(currentQuestion.id, e.target.value)}
                    allowClear
                    style={{
                      width: '100%',
                      borderRadius: '8px',
                      padding: '4px 8px',
                      borderColor: '#d9d9d9',
                      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.03)',
                      fontSize: '16px',
                    }}
                  />
                ) : currentQuestion.question_type === 'multiple_choice' ? (
                  <Checkbox.Group
                    value={getCurrentAnswer() as string[] || []}
                    onChange={v => handleAnswer(currentQuestion.id, v)}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {currentQuestion.options.map((o, i) => {
                        const label = `${String.fromCharCode(65 + i)}. ${o}`;
                        const value = String.fromCharCode(65 + i);

                        return (
                          <label
                            key={value}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              padding: '7px 0px',
                              borderRadius: '8px',
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                            }}
                          >
                            <Checkbox
                              value={value}
                              style={{ marginRight: '8px' }}
                            />
                            <span style={{ lineHeight: 1.5 }}>{label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </Checkbox.Group>
                ) : (
                  <Radio.Group
                    options={currentQuestion.options.map((o, i) => ({
                      label: `${String.fromCharCode(65 + i)}. ${o}`,
                      value: String.fromCharCode(65 + i)
                    }))}
                    value={getCurrentAnswer() as string || ''}
                    onChange={e => handleAnswer(currentQuestion.id, e.target.value)}
                  />
                )}
              </Card>
            )}
            </div>

            {/* 提交按钮区 */}
            {isLastArticle && isLastQuestionOfArticle && (
              <div className="p-4 border-t bg-gray-50">
                <div className="max-w-3xl mx-auto text-center">
                  <Button
                    type="primary"
                    size="large"
                    onClick={handleSubmit}
                    className="w-48 h-12 text-lg"
                  >
                    提交答案
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Spin>
  );
};

export default TestPage;
