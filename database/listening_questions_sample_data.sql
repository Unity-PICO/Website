-- listening_questions 示例数据
-- 为Test 1的各个部分添加题目

-- Test 1 Part 1 题目 (part_id = 1)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(1, 1, 'fill_blank', '预订者的姓名是 _______。', NULL, 'Johnson', 1),
(1, 2, 'fill_blank', '预订的房间类型是 _______。', NULL, 'double room', 1),
(1, 3, 'multiple_choice', '入住日期是什么时候？', '{"A": "3月15日", "B": "3月16日", "C": "3月17日", "D": "3月18日"}', 'B', 1),
(1, 4, 'fill_blank', '房间价格是每晚 _______ 英镑。', NULL, '85', 1),
(1, 5, 'multiple_choice', '早餐时间是？', '{"A": "7:00-9:00", "B": "7:30-9:30", "C": "8:00-10:00", "D": "8:30-10:30"}', 'B', 1),
(1, 6, 'fill_blank', '酒店的邮编是 _______。', NULL, 'SW1 2AB', 1),
(1, 7, 'multiple_choice', '最近的地铁站是？', '{"A": "Victoria Station", "B": "Green Park", "C": "Hyde Park Corner", "D": "Piccadilly Circus"}', 'A', 1),
(1, 8, 'fill_blank', '取消预订需要提前 _______ 小时通知。', NULL, '24', 1),
(1, 9, 'multiple_choice', '酒店提供的免费服务包括？', '{"A": "WiFi", "B": "停车", "C": "健身房", "D": "以上都是"}', 'D', 1),
(1, 10, 'fill_blank', '联系电话是 _______。', NULL, '020 7946 0958', 1);

-- Test 1 Part 2 题目 (part_id = 2)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(2, 11, 'multiple_choice', '博物馆开放时间是？', '{"A": "周一至周五", "B": "周二至周日", "C": "每天", "D": "周末"}', 'B', 1),
(2, 12, 'fill_blank', '成人门票价格是 _______ 英镑。', NULL, '12', 1),
(2, 13, 'multiple_choice', '学生票有多少折扣？', '{"A": "10%", "B": "20%", "C": "25%", "D": "50%"}', 'D', 1),
(2, 14, 'fill_blank', '特展的主题是 _______。', NULL, 'Ancient Egypt', 1),
(2, 15, 'multiple_choice', '导览服务的语言包括？', '{"A": "英语和法语", "B": "英语和德语", "C": "英语、法语和德语", "D": "英语、法语、德语和西班牙语"}', 'C', 1),
(2, 16, 'fill_blank', '博物馆商店位于 _______ 层。', NULL, 'ground', 1),
(2, 17, 'multiple_choice', '咖啡厅的营业时间是？', '{"A": "10:00-16:00", "B": "10:00-17:00", "C": "9:00-17:00", "D": "9:00-18:00"}', 'B', 1),
(2, 18, 'fill_blank', '停车费是每小时 _______ 英镑。', NULL, '2.5', 1),
(2, 19, 'multiple_choice', '最受欢迎的展览是？', '{"A": "恐龙化石", "B": "古埃及文物", "C": "现代艺术", "D": "自然历史"}', 'A', 1),
(2, 20, 'fill_blank', '博物馆的网站是 _______。', NULL, 'www.citymuseum.org', 1);

-- Test 1 Part 3 题目 (part_id = 3)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(3, 21, 'multiple_choice', '学生们讨论的作业主题是？', '{"A": "环境保护", "B": "可持续发展", "C": "气候变化", "D": "可再生能源"}', 'B', 1),
(3, 22, 'fill_blank', '作业的截止日期是 _______。', NULL, 'next Friday', 1),
(3, 23, 'multiple_choice', '报告的字数要求是？', '{"A": "1500字", "B": "2000字", "C": "2500字", "D": "3000字"}', 'C', 1),
(3, 24, 'matching', '将以下研究方法与其特点匹配：', '{"methods": ["问卷调查", "深度访谈", "实地观察"], "features": ["获得详细信息", "大样本数据", "自然环境中的行为"]}', '{"问卷调查": "大样本数据", "深度访谈": "获得详细信息", "实地观察": "自然环境中的行为"}', 1),
(3, 25, 'multiple_choice', '教授建议使用哪种参考文献格式？', '{"A": "APA", "B": "MLA", "C": "Harvard", "D": "Chicago"}', 'A', 1),
(3, 26, 'fill_blank', '小组成员需要在 _______ 之前提交初稿。', NULL, 'Wednesday', 1),
(3, 27, 'multiple_choice', '数据收集的主要困难是？', '{"A": "时间不够", "B": "样本太小", "C": "问题设计", "D": "受访者配合度"}', 'D', 1),
(3, 28, 'fill_blank', '建议的调查地点是 _______。', NULL, 'shopping center', 1),
(3, 29, 'multiple_choice', '报告的结构应该包括？', '{"A": "引言、方法、结果", "B": "引言、方法、结果、讨论", "C": "引言、文献综述、方法、结果、讨论", "D": "摘要、引言、文献综述、方法、结果、讨论、结论"}', 'D', 1),
(3, 30, 'fill_blank', '每个小组成员负责 _______ 个部分。', NULL, 'two', 1);

-- Test 1 Part 4 题目 (part_id = 4)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(4, 31, 'fill_blank', '讲座的主题是关于 _______ 的研究。', NULL, 'marine biology', 1),
(4, 32, 'multiple_choice', '海洋生物多样性面临的最大威胁是？', '{"A": "污染", "B": "过度捕捞", "C": "气候变化", "D": "栖息地破坏"}', 'C', 1),
(4, 33, 'fill_blank', '珊瑚礁覆盖了海洋面积的 _______%。', NULL, '0.1', 1),
(4, 34, 'multiple_choice', '珊瑚白化现象的主要原因是？', '{"A": "水温上升", "B": "海水酸化", "C": "营养不良", "D": "病毒感染"}', 'A', 1),
(4, 35, 'fill_blank', '研究团队在 _______ 年开始了这项长期研究。', NULL, '2010', 1),
(4, 36, 'multiple_choice', '保护海洋生物的有效措施包括？', '{"A": "建立海洋保护区", "B": "减少碳排放", "C": "控制污染", "D": "以上都是"}', 'D', 1),
(4, 37, 'fill_blank', '深海鱼类的数量在过去 _______ 年中下降了50%。', NULL, '30', 1),
(4, 38, 'multiple_choice', '可持续渔业的关键是？', '{"A": "限制捕捞量", "B": "改进捕捞技术", "C": "保护繁殖区域", "D": "以上都是"}', 'D', 1),
(4, 39, 'fill_blank', '海洋塑料污染每年造成 _______ 万海洋动物死亡。', NULL, '100', 1),
(4, 40, 'multiple_choice', '讲座提到的解决方案中，最重要的是？', '{"A": "国际合作", "B": "技术创新", "C": "公众教育", "D": "政策制定"}', 'A', 1);

-- Test 2 Part 1 题目 (part_id = 5)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(5, 1, 'fill_blank', '申请人的姓名是 _______。', NULL, 'Sarah Wilson', 1),
(5, 2, 'multiple_choice', '申请的课程是？', '{"A": "商务英语", "B": "学术英语", "C": "雅思预备", "D": "通用英语"}', 'C', 1),
(5, 3, 'fill_blank', '课程开始日期是 _______。', NULL, 'September 5th', 1),
(5, 4, 'multiple_choice', '课程时长是？', '{"A": "4周", "B": "6周", "C": "8周", "D": "12周"}', 'D', 1),
(5, 5, 'fill_blank', '每周上课 _______ 小时。', NULL, '20', 1),
(5, 6, 'multiple_choice', '课程费用是？', '{"A": "£1200", "B": "£1500", "C": "£1800", "D": "£2000"}', 'B', 1),
(5, 7, 'fill_blank', '住宿类型选择的是 _______。', NULL, 'homestay', 1),
(5, 8, 'multiple_choice', '到达机场是？', '{"A": "Heathrow", "B": "Gatwick", "C": "Stansted", "D": "Luton"}', 'A', 1),
(5, 9, 'fill_blank', '接机服务费用是 _______ 英镑。', NULL, '45', 1),
(5, 10, 'multiple_choice', '申请人的英语水平是？', '{"A": "初级", "B": "中级", "C": "中高级", "D": "高级"}', 'C', 1);

-- Test 2 Part 2 题目 (part_id = 6)
INSERT INTO listening_questions (part_id, question_number, question_type, question_text, options, correct_answer, points) VALUES
(6, 11, 'multiple_choice', '健身中心的开放时间是？', '{"A": "6:00-22:00", "B": "5:30-23:00", "C": "6:00-23:30", "D": "5:00-24:00"}', 'B', 1),
(6, 12, 'fill_blank', '月会员费是 _______ 英镑。', NULL, '35', 1),
(6, 13, 'multiple_choice', '新会员可以享受几次免费私教课？', '{"A": "1次", "B": "2次", "C": "3次", "D": "5次"}', 'B', 1),
(6, 14, 'fill_blank', '游泳池的长度是 _______ 米。', NULL, '25', 1),
(6, 15, 'multiple_choice', '瑜伽课程安排在？', '{"A": "周一和周三", "B": "周二和周四", "C": "周三和周五", "D": "周末"}', 'A', 1),
(6, 16, 'fill_blank', '健身中心位于 _______ 街。', NULL, 'High Street', 1),
(6, 17, 'multiple_choice', '停车是否免费？', '{"A": "完全免费", "B": "前2小时免费", "C": "会员免费", "D": "需要付费"}', 'C', 1),
(6, 18, 'fill_blank', '咨询电话是 _______。', NULL, '01234 567890', 1),
(6, 19, 'multiple_choice', '健身中心的特色设施是？', '{"A": "桑拿房", "B": "按摩浴缸", "C": "攀岩墙", "D": "以上都有"}', 'D', 1),
(6, 20, 'fill_blank', '团体课程最多 _______ 人参加。', NULL, '15', 1);