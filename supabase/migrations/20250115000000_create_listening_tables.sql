-- 创建听力测试表
CREATE TABLE listening_tests (
    id BIGSERIAL PRIMARY KEY,
    test_number INTEGER NOT NULL UNIQUE, -- 测试编号，如 1, 2, 3
    title VARCHAR(255) NOT NULL, -- 测试标题
    description TEXT, -- 测试描述
    difficulty INTEGER DEFAULT 1 CHECK (difficulty >= 1 AND difficulty <= 5), -- 难度等级 1-5
    total_parts INTEGER DEFAULT 4, -- 总部分数，雅思听力通常是4个部分
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建听力部分表
CREATE TABLE listening_parts (
    id BIGSERIAL PRIMARY KEY,
    test_id BIGINT NOT NULL REFERENCES listening_tests(id) ON DELETE CASCADE,
    part_number INTEGER NOT NULL, -- 部分编号，如 1, 2, 3, 4
    title VARCHAR(255) NOT NULL, -- 部分标题
    description TEXT, -- 部分描述
    audio_path VARCHAR(500) NOT NULL, -- 音频文件路径，存储在 Supabase Storage 中
    duration INTEGER, -- 音频时长（秒）
    instructions TEXT, -- 听力指导说明
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(test_id, part_number)
);

-- 创建听力题目表
CREATE TABLE listening_questions (
    id BIGSERIAL PRIMARY KEY,
    part_id BIGINT NOT NULL REFERENCES listening_parts(id) ON DELETE CASCADE,
    question_number INTEGER NOT NULL, -- 题目编号
    question_type VARCHAR(50) NOT NULL, -- 题目类型：multiple_choice, fill_blank, matching, etc.
    question_text TEXT NOT NULL, -- 题目内容
    options JSONB, -- 选择题选项（JSON格式）
    correct_answer TEXT NOT NULL, -- 正确答案
    points INTEGER DEFAULT 1, -- 分值
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建用户听力练习记录表
CREATE TABLE user_listening_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL, -- 关联用户
    test_id BIGINT NOT NULL REFERENCES listening_tests(id) ON DELETE CASCADE,
    part_id BIGINT NOT NULL REFERENCES listening_parts(id) ON DELETE CASCADE,
    answers JSONB NOT NULL, -- 用户答案（JSON格式）
    score INTEGER DEFAULT 0, -- 得分
    total_questions INTEGER NOT NULL, -- 总题数
    time_spent INTEGER, -- 用时（秒）
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_listening_parts_test_id ON listening_parts(test_id);
CREATE INDEX idx_listening_questions_part_id ON listening_questions(part_id);
CREATE INDEX idx_user_listening_attempts_user_id ON user_listening_attempts(user_id);
CREATE INDEX idx_user_listening_attempts_test_id ON user_listening_attempts(test_id);

-- 插入示例数据
INSERT INTO listening_tests (test_number, title, description, difficulty) VALUES
(1, 'IELTS Listening Test 1', '雅思听力模拟测试第一套', 3),
(2, 'IELTS Listening Test 2', '雅思听力模拟测试第二套', 3);

INSERT INTO listening_parts (test_id, part_number, title, description, audio_path, duration, instructions) VALUES
(1, 1, 'Part 1: Social Needs', '日常生活对话', 'listening/test1/part1.mp3', 300, '你将听到两个人之间的对话，请根据听到的内容回答问题。'),
(1, 2, 'Part 2: Social Needs', '日常生活独白', 'listening/test1/part2.mp3', 360, '你将听到一段独白，请根据听到的内容回答问题。'),
(1, 3, 'Part 3: Educational Context', '教育场景对话', 'listening/test1/part3.mp3', 420, '你将听到几个人之间的对话，请根据听到的内容回答问题。'),
(1, 4, 'Part 4: Educational Context', '学术讲座', 'listening/test1/part4.mp3', 480, '你将听到一段学术讲座，请根据听到的内容回答问题。');

INSERT INTO listening_parts (test_id, part_number, title, description, audio_path, duration, instructions) VALUES
(2, 1, 'Part 1: Social Needs', '日常生活对话', 'listening/test2/part1.mp3', 310, '你将听到两个人之间的对话，请根据听到的内容回答问题。'),
(2, 2, 'Part 2: Social Needs', '日常生活独白', 'listening/test2/part2.mp3', 350, '你将听到一段独白，请根据听到的内容回答问题。');

-- 添加更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_listening_tests_updated_at BEFORE UPDATE ON listening_tests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_listening_parts_updated_at BEFORE UPDATE ON listening_parts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_listening_questions_updated_at BEFORE UPDATE ON listening_questions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();