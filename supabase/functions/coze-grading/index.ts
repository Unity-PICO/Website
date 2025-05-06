// supabase/functions/coze-grading/index.ts

// 导入依赖项（带固定版本）
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { CozeAPI } from "https://esm.sh/@coze/api@1.1.0";

// 类型定义
interface EssayPayload {
  essay_id: string;
  content: string;
  question: string;
  user_id: string;
}

interface CozeMessage {
  type: string;
  content_type: string;
  content: string;
}

// 初始化客户端
const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const cozeClient = new CozeAPI({
  token: 'pat_EESL2yLWEl0GDXe2kGktdpEV8kZLL1mM4Jbd9V8HE6mNvHJP7IvKPIwmQV5fxud1',
  baseURL: "https://api.coze.cn",
  allowPersonalAccessTokenInBrowser: true
});


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info,apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders,
      status: 204,
    });
  }

  let payload: EssayPayload | undefined;
  try {
    payload = await req.json();
    if (!req.headers.get("authorization")) {
      throw new Error("缺少授权头");
    }

    if (!payload.essay_id || !payload.content || !payload.question) {
      throw new Error("无效的请求参数");
    }

    // 阶段1：发起批改请求
    const initialRes = await cozeClient.chat.stream({
    bot_id: '7471947798914269220',
    user_id: payload.user_id,
    additional_messages: [{
        content_type: "text",
        content: `题目：${payload.question}\n文章内容：${payload.content}`,
        role: "user",
        type: "question"
    }]
}).catch((error) => {
    console.error('Coze API调用出错，错误信息:', error);
    throw new Error(`Coze API调用出错: ${error.message}`);
});

if (initialRes.code!== 0) {
    console.error('Coze API返回错误，错误代码:', initialRes.code, '错误信息:', initialRes.msg);
    throw new Error(`Coze API错误 [${initialRes.code}]: ${initialRes.msg}`);
}

    // 阶段2：轮询结果
    const { conversation_id, id: chat_id } = initialRes.data;
    const POLL_TIMEOUT = 120_000; // 2分钟
    const startTime = Date.now();

    let status = "in_progress";
    while (status === "in_progress" && Date.now() - startTime < POLL_TIMEOUT) {
      const statusRes = await cozeClient.chat.retrieve({ conversation_id, chat_id });

      if (statusRes.code !== 0) {
        throw new Error(`状态查询失败 [${statusRes.code}]: ${statusRes.msg}`);
      }

      status = statusRes.data.status;
      if (status === "completed") break;

      await new Promise((r) => setTimeout(r, 2000)); // 2秒间隔
    }

    if (status !== "completed") {
      throw new Error(`处理超时，最终状态: ${status}`);
    }

    // 阶段3：获取结果
    const messageRes = await cozeClient.chat.message.list({ conversation_id, chat_id });
    const validMessage = messageRes.data.find((m: CozeMessage) =>
      m.type === "answer" && m.content_type === "text"
    );

    if (!validMessage) {
      throw new Error("未找到有效批改内容");
    }

    // 解析并验证结果
    const feedback = parseCozeResponse(validMessage.content);
    validateFeedback(feedback);

    // 更新数据库
    const { error } = await supabaseAdmin
     .from("essays")
     .update({
        status: "completed",
        ai_feedback: feedback,
        updated_at: new Date().toISOString(),
      })
     .eq("id", payload.essay_id);

    if (error) throw new Error(`数据库更新失败: ${error.message}`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    // 错误处理
    console.error("处理失败:", error);

    if (payload?.essay_id) {
      await supabaseAdmin
       .from("essays")
       .update({
          status: "failed",
          ai_feedback: { error: (error as Error).message },
          updated_at: new Date().toISOString(),
        })
       .eq("id", payload.essay_id);
    }

    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// 响应解析验证
function parseCozeResponse(raw: string) {
  try {
    const cleanJson = raw
     .replace(/^{.*?"data":"{/, "{")
     .replace(/}.*$/, "}")
     .replace(/\\"/g, '"');

    return JSON.parse(cleanJson);
  } catch (e) {
    throw new Error(`响应解析失败: ${(e as Error).message}`);
  }
}

function validateFeedback(fb: any) {
  const requiredFields = [
    "score",
    "annotations",
    "suggestions"
  ];

  const validStructure = requiredFields.every(f => f in fb);
  const validScore = Object.values(fb.score).every(v => typeof v === "number");

  if (!validStructure || !validScore) {
    throw new Error("AI返回数据结构异常");
  }
}
