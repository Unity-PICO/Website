// src/pages/Essay/Detail/index.tsx
import { PageContainer, ProCard, ProSkeleton } from '@ant-design/pro-components';
import { useParams } from '@umijs/max';
import supabase from '@/supabaseClient'
import { useEffect, useState } from 'react';
import { Collapse, Divider, Tag, Typography } from 'antd';

const { Text, Paragraph } = Typography;
const { Panel } = Collapse;

const highlightColors = {
  grammar: '#ff4d4f',
  vocabulary: '#1890ff',
  structure: '#722ed1'
};

export default function EssayDetail() {
  const { id } = useParams();
  const [essayData, setEssayData] = useState<{
    content: string;
    feedback: any;
    title: string;
  } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const { data } = await supabase
        .from('essays')
        .select('content, ai_feedback, title')
        .eq('id', id)
        .single();

      if (data) {
        setEssayData({
          content: data.content,
          feedback: data.ai_feedback,
          title: data.title
        });
      }
    };
    fetchData();
  }, [id]);

  if (!essayData) return <ProSkeleton />;

  const renderHighlightedContent = () => {
    let lastPos = 0;
    const elements = [];
    const sortedAnnotations = [...essayData.feedback.annotations].sort(
      (a, b) => a.start_pos - b.start_pos
    );

    sortedAnnotations.forEach((anno: any) => {
      // 添加未标注的普通文本
      elements.push(essayData.content.slice(lastPos, anno.start_pos));

      // 添加标注部分
      elements.push(
        <span style={{
          backgroundColor: `${highlightColors[anno.type]}20`,
          borderBottom: `2px dotted ${highlightColors[anno.type]}`
        }}>
          {essayData.content.slice(anno.start_pos, anno.end_pos)}
          <Tag color={highlightColors[anno.type]} style={{ marginLeft: 8 }}>
            {anno.type.toUpperCase()}
          </Tag>
        </span>
      );
      lastPos = anno.end_pos;
    });

    // 添加剩余文本
    elements.push(essayData.content.slice(lastPos));

    return (
      <ProCard title="原文批注" bordered>
        <Paragraph style={{ whiteSpace: 'pre-wrap', lineHeight: 2.5 }}>
          {elements.map((el, i) => (
            <span key={i}>{el}</span>
          ))}
        </Paragraph>
      </ProCard>
    );
  };

  return (
    <PageContainer title={essayData.title}>
      {renderHighlightedContent()}

      <Divider />

      <ProCard title="评分总览" bordered>
        <div style={{ display: 'flex', gap: 24 }}>
          {Object.entries(essayData.feedback.score).map(([key, value]) => (
            <div key={key}>
              <Text strong>{key.replace(/_/g, ' ').toUpperCase()}</Text>
              <br />
              <Text style={{ fontSize: 24 }}>{value}</Text>
            </div>
          ))}
        </div>
      </ProCard>

      <Divider />

      <ProCard title="提升建议" tabs={{ type: 'card' }}>
        {Object.entries(essayData.feedback.suggestions).map(([category, items]) => (
          <ProCard.TabPane
            key={category}
            tab={category.replace(/_/g, ' ').toUpperCase()}
          >
            <ul>
              {(items as string[]).map((item, i) => (
                <li key={i} style={{ marginBottom: 12 }}>
                  <Tag color="#2db7f5">{i + 1}</Tag>
                  {item}
                </li>
              ))}
            </ul>
          </ProCard.TabPane>
        ))}
      </ProCard>

      <Divider />

      <ProCard title="详细修改建议" bordered>
        <Collapse defaultActiveKey={['0']}>
          {essayData.feedback.annotations.map((anno: any, i: number) => (
            <Panel
              header={
                <span>
                  <Tag color={highlightColors[anno.type]}>
                    {anno.type.toUpperCase()}
                  </Tag>
                  {anno.comment}
                </span>
              }
              key={i}
            >
              <p>原文：{anno.original}</p>
              <p>建议：<Text type="success">{anno.suggestion}</Text></p>
              <p>说明：{anno.comment}</p>
            </Panel>
          ))}
        </Collapse>
      </ProCard>
    </PageContainer>
  );
}
