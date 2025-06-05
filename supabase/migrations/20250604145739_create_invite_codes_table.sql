-- 创建邀请码表
CREATE TABLE IF NOT EXISTS invite_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  is_single_use BOOLEAN DEFAULT false,
  max_uses INTEGER DEFAULT NULL,
  current_uses INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

-- 创建邀请码使用记录表
CREATE TABLE IF NOT EXISTS invite_code_usage (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  invite_code_id UUID REFERENCES invite_codes(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  used_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_email VARCHAR(255)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_invite_codes_code ON invite_codes(code);
CREATE INDEX IF NOT EXISTS idx_invite_codes_active ON invite_codes(is_active);
CREATE INDEX IF NOT EXISTS idx_invite_code_usage_code_id ON invite_code_usage(invite_code_id);
CREATE INDEX IF NOT EXISTS idx_invite_code_usage_user_id ON invite_code_usage(user_id);

-- 创建更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_invite_codes_updated_at BEFORE UPDATE ON invite_codes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 插入一些示例邀请码
INSERT INTO invite_codes (code, description, is_single_use, max_uses) VALUES
('WELCOME2024', '欢迎新用户邀请码', false, 100),
('TEACHER001', '教师专用邀请码', false, 50),
('STUDENT001', '学生专用邀请码', false, 200),
('ONETIME001', '一次性邀请码示例', true, 1);

-- 创建RLS策略
ALTER TABLE invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_code_usage ENABLE ROW LEVEL SECURITY;

-- 允许所有人查看有效的邀请码（用于验证）
CREATE POLICY "Allow public to read active invite codes" ON invite_codes
    FOR SELECT USING (is_active = true);

-- 只允许管理员管理邀请码
CREATE POLICY "Allow admin to manage invite codes" ON invite_codes
    FOR ALL USING (auth.jwt() ->> 'role' = 'admin');

-- 允许用户查看自己的使用记录
CREATE POLICY "Users can view their own usage" ON invite_code_usage
    FOR SELECT USING (auth.uid() = user_id);

-- 允许插入使用记录
CREATE POLICY "Allow insert usage records" ON invite_code_usage
    FOR INSERT WITH CHECK (true);