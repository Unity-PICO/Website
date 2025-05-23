// src/pages/Essay/Detail/index.tsx
import React from 'react';
import { PageContainer, ProCard, ProSkeleton } from '@ant-design/pro-components';
import { useParams } from '@umijs/max';
import supabase from '@/supabaseClient'
import { useEffect, useState } from 'react';
import { Collapse, Divider, Tag, Typography, Row, Col, Statistic, Card, Popover, Slider, Space } from 'antd';

const { Text, Paragraph } = Typography;
const { Panel } = Collapse;

const highlightColors = {
  grammar: '#52c41a',
  vocabulary: '#52c41a',
  structure: '#52c41a',
  衔接手段: '#52c41a',
  数据对比: '#52c41a',
  写作逻辑: '#52c41a'
};

export default function EssayDetail() {
  const { id } = useParams();
  const [fontSize, setFontSize] = useState(16); // 添加字体大小状态
  const [essayData, setEssayData] = useState<{
    content: string;
    feedback: any;
    title: string;
    scores: {
      acc?: number;
      word?: number;
      score?: number;
      fluence?: number;
      complete?: number;
    };
    rawFeedback?: string; // 添加原始反馈数据字段用于调试
  } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const { data } = await supabase
        .from('essays')
        .select('content, ai_feedback, title, score')
        .eq('id', id)
        .single();

      if (data) {
        let parsedData = [];
        try {
          console.log('开始解析AI批改内容...');
          console.log('原始AI反馈数据类型:', typeof data.ai_feedback);
          
          // 打印完整的原始数据用于调试
          console.log('原始AI反馈数据完整内容:', data.ai_feedback);
          
          // 解析第一层：将字符串转为JSON对象或直接使用对象
          const outerData = typeof data.ai_feedback === 'string' 
            ? JSON.parse(data.ai_feedback)
            : data.ai_feedback;
          
          console.log('第一层解析完成:', JSON.stringify(outerData).slice(0, 100) + '...');
          
          // 初始化解析结果
          let extractedData = null;
          
          // 解析第二层：检查是否有data属性
          if (outerData?.data) {
            console.log('检测到outerData.data，类型:', typeof outerData.data);
            
            // 打印完整的data内容用于调试
            console.log('outerData.data完整内容:', outerData.data);
            
            // 尝试在解析前检查和处理markdown代码块
            let dataToParse = outerData.data;
            if (typeof dataToParse === 'string' && dataToParse.includes('```')) {
              console.log('检测到markdown代码块标记，尝试提前处理...');
              // 提取代码块内容
              const codeBlockMatch = dataToParse.match(/```(?:json)?\s*\n([\s\S]*?)\n```/m);
              if (codeBlockMatch && codeBlockMatch[1]) {
                console.log('成功提取markdown代码块，内容长度:', codeBlockMatch[1].length);
                dataToParse = codeBlockMatch[1];
              }
            }
            
            let middleData;
            try {
              middleData = typeof dataToParse === 'string'
                ? JSON.parse(dataToParse)
                : dataToParse;
              console.log('第二层解析成功，middleData类型:', typeof middleData);
            } catch (parseError) {
              console.error('第二层解析失败:', parseError.message);
              console.log('尝试提取JSON数组...');
              
              if (typeof dataToParse === 'string') {
                // 尝试查找和提取JSON数组
                const startBracket = dataToParse.indexOf('[');
                const endBracket = dataToParse.lastIndexOf(']');
                
                if (startBracket !== -1 && endBracket !== -1 && endBracket > startBracket) {
                  const jsonArrayStr = dataToParse.substring(startBracket, endBracket + 1);
                  console.log('提取到可能的JSON数组，长度:', jsonArrayStr.length);
                  console.log('数组内容片段:', jsonArrayStr.substring(0, 100) + '...');
                  
                  try {
                    middleData = JSON.parse(jsonArrayStr);
                    console.log('成功解析提取的JSON数组');
                  } catch (arrayParseError) {
                    console.error('解析提取的JSON数组失败:', arrayParseError.message);
                    // 使用原始数据，后续处理将尝试其他方法
                    middleData = dataToParse;
                  }
                } else {
                  console.log('未找到有效的JSON数组标记');
                  middleData = dataToParse;
                }
              } else {
                middleData = dataToParse;
              }
            }
            
            console.log('第二层处理完成，middleData类型:', typeof middleData);
            
            // 尝试从middleData直接获取数据
            if (Array.isArray(middleData)) {
              console.log('middleData已经是数组，直接使用');
              extractedData = middleData;
            }
            // 检查是否有data属性并尝试从Markdown代码块中提取JSON数据
            else if (middleData?.data && typeof middleData.data === 'string') {
              console.log('检测到middleData.data，尝试从Markdown代码块中提取...');
              const dataString = middleData.data;
              
              // 尝试多种模式匹配Markdown代码块中的JSON
              // 模式1: ```json\n[...内容...]\n```
              // 使用更健壮的正则表达式来处理Markdown代码块
              console.log('原始dataString长度:', dataString.length);
              console.log('dataString前100个字符:', dataString.substring(0, 100));
              
              // 尝试多种正则表达式模式匹配
              let match = null;
              const regexPatterns = [
                // 增强模式1：带语言标识的代码块
                /```(?:json)?\s*\n([\s\S]*?)\n```/m,
                // 增强模式2：忽略前后空格的代码块
                /```\s*([\s\S]*?)\s*```/m,
                // 增强模式3：处理转义反引号
                /```((?:[^`]|`(?!``))*?)```/m
              ];
              
              for (const regex of regexPatterns) {
                console.log('尝试正则模式:', regex);
                const tempMatch = dataString.match(regex);
                if (tempMatch && tempMatch[1]) {
                  console.log('匹配成功，匹配内容长度:', tempMatch[1].length);
                  match = tempMatch;
                  break;
                }
              }
              
              // 如果所有正则尝试都失败，使用手动提取方法
              if (!match) {
                console.log('所有正则匹配都失败，尝试手动提取JSON...');
                // 寻找第一个[和最后一个]来提取JSON数组
                const start = dataString.indexOf('[');
                const end = dataString.lastIndexOf(']');
                
                if (start !== -1 && end !== -1 && end > start) {
                  // 手动构建一个匹配结果
                  match = {
                    0: dataString.substring(start, end + 1),
                    1: dataString.substring(start, end + 1)
                  };
                  console.log('手动提取JSON成功，长度:', match[1].length);
                }
              }
              
              if (match && match[1]) {
                console.log('成功匹配到Markdown代码块');
                
                // 对提取的内容进行清理和预处理
                let jsonContent = match[1];
                console.log('原始匹配内容的前50个字符:', jsonContent.substring(0, 50));
                
                // 清理反引号和非标准JSON格式
                // 1. 移除可能存在的前后反引号
                jsonContent = jsonContent.replace(/^```[\s\S]*?\n/, '').replace(/\n```$/, '');
                
                // 2. 移除常见的转义字符
                jsonContent = jsonContent.replace(/\\n/g, '\n')
                  .replace(/\\r/g, '\r')
                  .replace(/\\t/g, '\t')
                  .replace(/\\\\/g, '\\')
                  .replace(/\\'/g, "'");
                
                // 3. 处理JSON内可能存在的反引号和其他特殊字符（导致解析错误的主要原因）
                // 增强反引号清理逻辑
                jsonContent = jsonContent
                  .replace(/\\`/g, '')
                  .replace(/[`'']/g, '')
                  .replace(/[""]/g, '"')
                  .replace(/\u201c|\u201d/g, '"');
                jsonContent = jsonContent.replace(/[\u0000-\u001F\u007F-\u009F]/g, ''); // 移除控制字符
                
                // 4. 处理非标准的JSON格式标记，如Markdown的代码块标记
                jsonContent = jsonContent.replace(/```[\s\S]*?```/g, ''); // 移除剩余的代码块标记
                
                console.log('清理后内容:', {
                  length: jsonContent.length,
                  first100: jsonContent.substring(0, 100),
                  hasBacktick: /`/.test(jsonContent)
                });
                console.log('清理后内容片段:', {
                  head: jsonContent.substring(0, 50),
                  tail: jsonContent.slice(-50),
                  length: jsonContent.length
                });
                
                try {
                  extractedData = JSON.parse(jsonContent);
                  console.log('从Markdown代码块中解析JSON成功');
                } catch (jsonError) {
                  console.error('JSON解析失败详情:', {
                  errorMessage: jsonError.message,
                  errorStack: jsonError.stack,
                  partialContent: jsonContent.substring(Math.max(0, jsonError.index - 50), jsonError.index + 50)
                });
                  
                  // 进一步尝试处理非标准JSON格式
                  try {
                    // 查找数组开始和结束位置
                    const arrayStart = jsonContent.indexOf('[');
                    const arrayEnd = jsonContent.lastIndexOf(']');
                    
                    if (arrayStart !== -1 && arrayEnd !== -1 && arrayEnd > arrayStart) {
                      const arrayContent = jsonContent.substring(arrayStart, arrayEnd + 1);
                      console.log('提取数组内容尝试解析，前50个字符:', arrayContent.substring(0, 50));
                      extractedData = JSON.parse(arrayContent);
                      console.log('通过提取数组内容解析JSON成功');
                    } else {
                      throw new Error('无法在内容中找到有效的JSON数组');
                    }
                  } catch (extractError) {
                    console.error('所有JSON解析方法均失败:', extractError);
                    // 最后一次尝试：使用正则表达式提取有效的JSON对象数组
                    try {
                      const validJsonRegex = /(\[\s*(?:{[\s\S]*?}\s*,?\s*)+\])/;
                      const validMatch = jsonContent.match(validJsonRegex);
                      if (validMatch && validMatch[0]) {
                        extractedData = JSON.parse(validMatch[0]);
                        console.log('使用正则表达式提取有效JSON成功');
                      }
                    } catch (regexError) {
                      console.error('正则表达式提取JSON失败:', regexError);
                    }
                  }
                }
              }
              // 如果上面的匹配失败，尝试直接解析字符串本身
              else {
                console.log('未匹配到Markdown代码块，尝试直接解析字符串...');
                try {
                  extractedData = JSON.parse(dataString);
                  console.log('直接解析字符串成功');
                } catch (directParseError) {
                  console.error('直接解析字符串失败:', directParseError);
                  // 尝试找到JSON数组的开始和结束位置
                  const arrayStartIndex = dataString.indexOf('[');
                  const arrayEndIndex = dataString.lastIndexOf(']');
                  
                  if (arrayStartIndex !== -1 && arrayEndIndex !== -1 && arrayEndIndex > arrayStartIndex) {
                    try {
                      const jsonArrayString = dataString.substring(arrayStartIndex, arrayEndIndex + 1);
                      extractedData = JSON.parse(jsonArrayString);
                      console.log('提取JSON数组并解析成功');
                    } catch (arrayError) {
                      console.error('提取JSON数组解析失败:', arrayError);
                    }
                  }
                }
              }
            }
          }
          
          // 如果从嵌套结构中提取失败，尝试直接从原始数据中提取
          if (!extractedData && typeof data.ai_feedback === 'string') {
            console.log('从嵌套结构提取失败，尝试直接从原始数据中提取...');
            
            // 尝试找到JSON数组
            const jsonRegex = /\[\s*{\s*".*?"\s*:\s*".*?"[\s\S]*?\}\s*\]/m;
            const match = data.ai_feedback.match(jsonRegex);
            
            if (match && match[0]) {
              try {
                extractedData = JSON.parse(match[0]);
                console.log('直接从原始数据中提取JSON数组成功');
              } catch (error) {
                console.error('直接从原始数据中提取JSON数组失败:', error);
              }
            }
          }
          
          // 使用提取的数据或保持空数组
          if (extractedData && Array.isArray(extractedData)) {
            parsedData = extractedData;
            console.log(`成功解析到${parsedData.length}条批注数据`);
          } else {
            console.warn('未能解析到有效的批注数据，使用空数组');
            parsedData = [];
          }
          
          // 确保数据是数组
          parsedData = Array.isArray(parsedData) ? parsedData : [];
        } catch (error) {
          console.error('JSON解析失败:', error);
          parsedData = [];
        }
        let parsedScores = {};
        try {
          console.log('原始分数数据:', data.score);
          console.log('分数数据类型:', typeof data.score);
          
          if (data.score) {
            if (typeof data.score === 'object') {
              // 如果score已经是对象，检查它是否有data属性
              console.log('Score是对象，检查data属性:', data.score.data);
              
              if (data.score.data) {
                console.log('Score.data的类型:', typeof data.score.data);
                if (typeof data.score.data === 'string') {
                  // 尝试解析JSON字符串
                  try {
                    parsedScores = JSON.parse(data.score.data);
                    console.log('从score.data解析JSON成功:', parsedScores);
                  } catch (jsonError) {
                    console.error('解析score.data失败:', jsonError);
                    // 如果解析失败，直接使用data.score作为对象
                    parsedScores = data.score;
                    console.log('使用原始score对象:', parsedScores);
                  }
                } else if (typeof data.score.data === 'object') {
                  // 如果data已经是对象，直接使用
                  parsedScores = data.score.data;
                  console.log('直接使用score.data对象:', parsedScores);
                }
              } else {
                // 如果没有data属性，可能整个score对象就是评分数据
                parsedScores = data.score;
                console.log('使用完整score对象作为评分:', parsedScores);
              }
            } else if (typeof data.score === 'string') {
              // 如果score是字符串，尝试解析
              try {
                parsedScores = JSON.parse(data.score);
                console.log('直接从score字符串解析JSON成功:', parsedScores);
              } catch (jsonError) {
                console.error('解析score字符串失败:', jsonError);
              }
            }
          } else {
            console.warn('分数数据不存在');
          }
          
          // 确保parsedScores是对象
          parsedScores = typeof parsedScores === 'object' ? parsedScores : {};
          console.log('最终的评分数据:', parsedScores);
        } catch (error) {
          console.error('分数解析失败:', error);
        }

        setEssayData({
          content: data.content,
          feedback: parsedData,
          title: data.title,
          scores: parsedScores,
          rawFeedback: typeof data.ai_feedback === 'string'
            ? data.ai_feedback
            : JSON.stringify(data.ai_feedback, null, 2)
        });
      }
    };
    fetchData();
  }, [id]);

  if (!essayData) return <ProSkeleton />;

  const renderHighlightedContent = () => {
    const annotationMap = new Map();
    if (Array.isArray(essayData.feedback)) {
      essayData.feedback.forEach((item: any) => {
        annotationMap.set(item.原文内容, item);
      });
    }

    return (
      <ProCard 
        title={
          <Space>
            <span>原文批注</span>
            <div style={{ width: 200, marginLeft: 16 }}>
              <Space>
                <span style={{ fontSize: 12 }}>字号：</span>
                <Slider
                  min={12}
                  max={24}
                  value={fontSize}
                  onChange={setFontSize}
                  style={{ width: 120 }}
                />
                <span style={{ fontSize: 12 }}>{fontSize}px</span>
              </Space>
            </div>
          </Space>
        } 
        bordered
      >
        <Paragraph style={{ 
          whiteSpace: 'pre-wrap', 
          fontFamily: 'monospace', 
          lineHeight: 2.5,
          fontSize: `${fontSize}px` 
        }}>
          {essayData.content.split('\n').map((paragraph, pIndex) => {
            // 查找当前段落中是否包含任何批注的原文内容
            const annotations = Array.from(annotationMap.values()).filter(
              (item: any) => paragraph.includes(item.原文内容)
            );

            if (annotations.length === 0) {
              return (
                <span key={pIndex}>
                  {paragraph}
                  <br />
                </span>
              );
            }

            // 如果段落包含批注内容，进行标记
            let lastIndex = 0;
            const elements = [];
            const sortedAnnotations = annotations.sort((a: any, b: any) => 
              paragraph.indexOf(a.原文内容) - paragraph.indexOf(b.原文内容)
            );

            sortedAnnotations.forEach((annotation: any, aIndex: number) => {
              const startIndex = paragraph.indexOf(annotation.原文内容);
              if (startIndex > lastIndex) {
                elements.push(
                  <span key={`${pIndex}-${aIndex}-text`}>
                    {paragraph.slice(lastIndex, startIndex)}
                  </span>
                );
              }

              elements.push(
                <span
                  key={`${pIndex}-${aIndex}-highlight`}
                  style={{
                    backgroundColor: '#52c41a20',
                    borderBottom: '2px dotted #52c41a',
                    padding: '2px 4px',
                    margin: '0 2px',
                    borderRadius: '2px',
                    position: 'relative',
                    display: 'inline-block'
                  }}
                >
                  {annotation.原文内容}
                  <Popover
                    content={
                      <div style={{ maxWidth: 300 }}>
                        <div style={{ marginBottom: 8 }}>
                          <Text strong>问题类型：</Text>
                          <Text>{annotation.问题类型}</Text>
                        </div>
                        <div>
                          <Text strong>批注说明：</Text>
                          <Text>{annotation.批注说明}</Text>
                        </div>
                      </div>
                    }
                    title="批注详情"
                    trigger="click"
                  >
                    <Tag 
                      color="#52c41a"
                      style={{ 
                        position: 'absolute',
                        top: '-18px',
                        right: '0',
                        fontSize: '12px',
                        padding: '0 4px',
                        height: '16px',
                        lineHeight: '16px',
                        cursor: 'pointer'
                      }}
                    >
                      {annotation.问题类型?.toUpperCase?.()}
                    </Tag>
                  </Popover>
                </span>
              );

              lastIndex = startIndex + annotation.原文内容.length;
            });

            if (lastIndex < paragraph.length) {
              elements.push(
                <span key={`${pIndex}-end`}>
                  {paragraph.slice(lastIndex)}
                </span>
              );
            }

            return (
              <div key={pIndex} style={{ margin: '8px 0' }}>
                {elements}
                <br />
              </div>
            );
          })}
        </Paragraph>
      </ProCard>
    );
  };

  // 渲染评分卡片
  const renderScoreCards = () => {
    const { scores } = essayData;
    
    // 记录评分数据用于调试
    console.log('渲染评分卡片，评分数据:', scores);
    
    // 评分项的中文标签
    const scoreLabels = {
      acc: '准确性',
      word: '词汇使用',
      score: '总分',
      fluence: '流畅度',
      complete: '完整性'
    };

    return (
      <ProCard title="作文评分" bordered headerBordered style={{ marginBottom: 24 }}>
        <Row gutter={[16, 16]}>
          {Object.entries(scores).map(([key, value]) => (
            <Col xs={12} sm={8} md={6} lg={4} key={key}>
              <Card bordered={false}>
                <Statistic 
                  title={scoreLabels[key as keyof typeof scoreLabels]} 
                  value={value} 
                  precision={1}
                  valueStyle={{
                    color: value >= 7 ? '#3f8600' : value >= 5 ? '#1890ff' : '#cf1322'
                  }}
                  suffix="/10"
                />
              </Card>
            </Col>
          ))}
        </Row>
      </ProCard>
    );
  };

  // 在return语句中添加评分统计和详细批注
  return (
    <PageContainer title={essayData.title}>
      {renderScoreCards()}
      {renderHighlightedContent()}

      <ProCard title="详细批注" bordered headerBordered style={{ marginTop: 24 }}>
        <Collapse accordion>
          {essayData.feedback?.filter(f => f.问题类型).map((item: any, index: number) => (
            <Panel 
              header={`问题 ${index + 1} - ${item.问题类型}`} 
              key={index}
              extra={<Tag color={highlightColors[item.问题类型] || '#d9d9d9'}>{item.问题类型?.toUpperCase?.()}</Tag>}
            >
              <Text strong>原文内容：</Text>
              <Paragraph>{item.原文内容}</Paragraph>
              <Text strong>修改建议：</Text>
              <Paragraph>{item.批注说明}</Paragraph>
            </Panel>
          ))}
        </Collapse>
      </ProCard>
    </PageContainer>
  );
}
