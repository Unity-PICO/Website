/**
 * @name umi 的路由配置
 * @description 只支持 path,component,routes,redirect,wrappers,name,icon 的配置
 * @param path  path 只支持两种占位符配置，第一种是动态参数 :id 的形式，第二种是 * 通配符，通配符只能出现路由字符串的最后。
 * @param component 配置 location 和 path 匹配后用于渲染的 React 组件路径。可以是绝对路径，也可以是相对路径，如果是相对路径，会从 src/pages 开始找起。
 * @param routes 配置子路由，通常在需要为多个路径增加 layout 组件时使用。
 * @param redirect 配置路由跳转
 * @param wrappers 配置路由组件的包装组件，通过包装组件可以为当前的路由组件组合进更多的功能。 比如，可以用于路由级别的权限校验
 * @param name 配置路由的标题，默认读取国际化文件 menu.ts 中 menu.xxxx 的值，如配置 name 为 login，则读取 menu.ts 中 menu.login 的取值作为标题
 * @param icon 配置路由的图标，取值参考 https://ant.design/components/icon-cn， 注意去除风格后缀和大小写，如想要配置图标为 <StepBackwardOutlined /> 则取值应为 stepBackward 或 StepBackward，如想要配置图标为 <UserOutlined /> 则取值应为 user 或者 User
 * @doc https://umijs.org/docs/guides/routes
 */
export default [
  {
    path: '/user',
    layout: false,
    routes: [
      {
        name: 'login',
        path: '/user/login',
        component: './User/Login',
      },
      {
        name: 'register',
        path: '/user/register',
        component: './User/Register',
      },
    ],
  },
  {
    path: '/welcome',
    name: 'welcome',
    icon: 'smile',
    component: './Welcome',
  },
  {
    path: '/',
    redirect: '/welcome',
  },
  {
    path: '/student/assignments',
    name: '我的任务',
    icon: 'ProjectOutlined',
    component: './student/AssignmentList',
  },
  {
    path: '/student/assignments/:id',
    name: '任务详情',
    component: './student/AssignmentDetail',
    hideInMenu: true,
  },
  {
    path: '/spelling',
    name: '单词训练',
    icon: 'BookOutlined',
    routes: [
      {
        path: '/spelling/word-spelling',
        component: './WordSpelling/index',
        name: "单词听写",
        icon:'FileWordOutlined',
      },
      {
        path: '/spelling/synonym-discrimination',
        name: '近义词辨析',
        component: './SynonymDiscrimination',
        icon: 'BookOutlined',
      },
    ]
  },
  {
    path: '/listening',
    name: '听力训练',
    icon: 'SoundOutlined',
    routes: [
      {
        name: '听力练习',
        icon: 'SoundOutlined',
        path: '/listening',
        component: './ListeningList',
      },
      {
        name: 'listening-practice',
        path: '/listening/test/:testId',
        component: './ListeningPractice',
        hideInMenu: true,
      },
      {
        path: '/listening/history',
        name: '听力历史',
        icon: 'HistoryOutlined',
        component: './ListeningHistory',
      },
      {
        path: '/listening/detail/:testId',
        name: '听力详情',
        component: './ListeningDetail',
        hideInMenu: true,
      },
    ]
  },
  {
    path: '/speaking',
    name: '口语训练',
    icon: 'MessageOutlined',
    routes: [
      {
        path: '/speaking/speaking',
        name: '模拟考试',
        component: './SpeakingPractice',
        icon:'MessageOutlined',
      },
      {
        path: '/speaking/question-practice',
        name: '日常练习（开发中）',
        component: './SpeakingQuestionPractice',
        icon:'AudioOutlined',
      },
    ]
  },
  {
    path: '/reading',
    name: '阅读训练',
    icon: 'ReadOutlined',
    routes: [
      {
        path:'/reading/reading_selection',
        component: './GroupSelection/index',
        name:"阅读练习",
        icon:'ReadOutlined',
      },
      {
        path:'/reading/reading/:groupId',
        component:'./QuestionAnswering/index',
        name:"阅读回答",
        hideInMenu:true,
      },
      {
        path: '/reading/reading/history',
        name: '阅读历史',
        component: './ReadingHistory/index',
        icon:'ReadOutlined',
      },
      {
        path: '/reading/reading/detail/:groupId',
        name: '阅读详情',
        component: './ReadingDetail/index',
        hideInMenu: true
      },
    ]
  },
  {
    path: '/writing',
    name: '作文训练',
    icon: 'EditOutlined',
    routes: [
      {
        path: '/writing/writing',
        name:'写作训练',
        component: './WritingList',
        icon:'EditOutlined',
      },
      {
        path: '/writing/writing/start/:id',
        name: '作文开始',
        component: './Writing/Start',
        hideInMenu: true
      },
      {
        path: '/writing/my-essays',
        name: '我的作文',
        component: './EssayList',
        icon:'EditOutlined',
      },
      {
        path: '/writing/essay/:id',
        name: '作文详情',
        hideInMenu: true,
        component: './EssayDetail',
      },
    ]
  },
  {
    path: '/teacher',
    name: '教师功能',
    icon: 'SolutionOutlined',
    routes: [
      {
        path: '/teacher/word-import',
        name: '导入单词',
        component: './WordImportPage',
      },
      {
        path: '/teacher/assignments',
        name: '发布任务',
        component: './teacher/AssignmentCreation',
      },
      {
        path: '/teacher/assignment-management',
        name: '任务管理',
        component: './teacher/AssignmentManagement',
      },
      {
        path: '/teacher/student-management',
        name: '学生管理',
        component: './StudentManagement',
        icon: 'TeamOutlined',
      },
      {
        path: '/teacher/admin',
        name: '管理后台',
        component: './admin',
      },
    ],
  },
  {
    path:'/settings',
    component: './settings/index',
    name:"设置页面",
    icon:'SettingOutlined',
  },
  {
    path: '*',
    layout: false,
    component: './404',
  },
];
