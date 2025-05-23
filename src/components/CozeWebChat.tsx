import { useEffect } from 'react';

const COZE_SDK_URL =
  'https://lf-cdn.coze.cn/obj/unpkg/flow-platform/chat-app-sdk/1.2.0-beta.8/libs/cn/index.js';

export default function CozeWebChat() {
  useEffect(() => {
    // 动态加载 SDK 脚本
    if (!window.CozeWebSDK) {
      const script = document.createElement('script');
      script.src = COZE_SDK_URL;
      script.async = true;
      script.onload = () => {
        // 初始化 SDK
        if (window.CozeWebSDK) {
          new window.CozeWebSDK.WebChatClient({
            /**
             * 代理或应用设置
             * 针对代理
             * @param config.bot_id - 代理ID。
             * 针对应用
             * @param config.type - 集成 Coze 应用时，必须设置为 app。
             * @param config.appInfo.appId - AI 应用ID。
             * @param config.appInfo.workflowId - 工作流或 chatflow ID。
             */
            config: {
              bot_id: '7507227420169748532',
            },
            /**
             * auth 属性用于配置认证方式。
             * @param type - 认证方式，默认值为 'unauth'，即无需认证；推荐设置为 'token'，即通过 PAT（个人访问令牌）或 OAuth 认证。
             * @param token - 当 type 设置为 'token' 时，需要配置 PAT（个人访问令牌）或 OAuth access key。
             * @param onRefreshToken - 当 access key 过期时，可按需设置新的 key。
             */
            auth: {
              type: 'token',
              token: 'pat_bBOerm9mcyCgAuH7qY7JsyccpgjXxoPFXs011bCiar56F3ON0r1zZGQB4zJJ75d9', // TODO: 替换为你的 token
              onRefreshToken: async () => '',
            },
            /**
             * userInfo 参数用于设置聊天框中代理用户信息的展示。
             * @param userInfo.id - 代理用户的ID。
             * @param userInfo.url - 用户头像的URL地址。
             * @param userInfo.nickname - 代理用户的昵称。
             */
            userInfo: {
              id: 'user',
              url: 'https://lf-coze-web-cdn.coze.cn/obj/coze-web-cn/obric/coze/favicon.1970.png',
              nickname: 'Learner',
            },
            ui: {
              /**
               * ui.base 参数用于添加聊天窗口的整体 UI 效果。
               * @param base.icon - 应用图标URL。
               * @param base.layout - 代理聊天框窗口的布局风格，可设置为 'pc' 或 'mobile'。
               * @param base.lang - 代理的系统语言，可设置为 'en' 或 'zh-CN'。
               * @param base.zIndex - 聊天框的 z-index。
               */
              base: {
                icon: 'https://lf-coze-web-cdn.coze.cn/obj/coze-web-cn/obric/coze/favicon.1970.png',
                layout: 'pc',
                lang: 'zh-CN',
                zIndex: 1000,
              },
              /**
               * 控制聊天框的 UI 和基础能力。
               * @param chatBot.title - 聊天框标题
               * @param chatBot.uploadable - 是否支持文件上传。
               * @param chatBot.width - PC 端代理窗口宽度，单位 px，默认 460。
               * @param chatBot.el - 设置聊天框放置的容器（Element）。
               */
              chatBot: {
                title: 'Coze Bot',
                uploadable: false,
                width: 390,
              },
              /**
               * 控制是否显示页面右下角的悬浮球。
               */
              asstBtn: {
                isNeed: true,
              },
              /**
               * ui.footer 参数用于添加聊天窗口底部。
               * @param footer.isShow - 是否显示底部文案模块。
               * @param footer.expressionText - 底部显示的文本信息。
               * @param footer.linkvars - 底部文案中的链接及地址。
               */
              footer: {
                isShow: true,
                expressionText: '🤖 本服务由 HIT-COZE 驱动',
                linkvars: [
                  {
                    text: '了解更多',
                    url: 'https://coze.cn',
                  },
                ],
              },
            },
          });
        }
      };
      document.body.appendChild(script);
    }
  }, []);

  return null; // 该组件不渲染任何内容
}
