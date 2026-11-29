import bcrypt from 'bcryptjs';
import { db, initSchema } from './schema.js';

function backfillRichEditorialFields(): void {
  // 1. 为已有文章补齐示例「一分钟速览」与「延伸参考」（仅在为空时回填，不覆盖人工编辑）
  const claudeShip = db
    .prepare("SELECT id, key_takeaways, references_json FROM articles WHERE slug = 'claude-ship-workflow-guide'")
    .get() as { id?: number; key_takeaways?: string; references_json?: string } | undefined;
  if (claudeShip?.id && (!claudeShip.key_takeaways || claudeShip.key_takeaways === '[]')) {
    db.prepare('UPDATE articles SET key_takeaways = ?, references_json = ?, likes_count = MAX(likes_count, 42) WHERE id = ?').run(
      JSON.stringify([
        '把 PR 提交后的 CI 排错、主干冲突修复与风格意见收拢封装成声明式发布闭环，减少心流打断。',
        '实测 120 个端到端测试的 Monorepo 中，78% 的常规 CI 失败可在 4 分钟内自动修好并重跑通过。',
        '通过仓库内 SHIP_RULES.md 设定安全护栏，真正需要人类拍板的只剩「需求本身有歧义」的架构决策。',
      ]),
      JSON.stringify([
        { title: 'Anthropic Claude Code 官方文档', url: 'https://docs.anthropic.com/', source_name: 'Anthropic Docs' },
        { title: '声明式 CI/CD 策略设计指南', url: 'https://github.com/features/actions', source_name: 'GitHub' },
        { title: 'MCP 工具协议与本地沙箱安全模型', url: 'https://modelcontextprotocol.io/', source_name: 'MCP' },
      ]),
      claudeShip.id
    );
  }

  // 2. 为最新一期存量日报补齐「今天的主线」「其余速查」「轮次」与「扫描数」（仅当 threads 与 quick_items 均为空时）
  const latestBrief = db
    .prepare("SELECT id, brief_date, threads, quick_items, scanned_count FROM daily_briefs ORDER BY brief_date DESC LIMIT 1")
    .get() as { id?: number; brief_date?: string; threads?: string; quick_items?: string; scanned_count?: number } | undefined;
  if (
    latestBrief?.id &&
    (!latestBrief.threads || latestBrief.threads === '[]') &&
    (!latestBrief.quick_items || latestBrief.quick_items === '[]')
  ) {
    const sampleThreads = [
      {
        id: 'seed-thread-1',
        title: 'AI 编程从「辅助写代码」全面跨入「自动验收与放行」',
        category: 'AI 实操',
        summary:
          '从 Anthropic 的 Claude Ship 声明式合并规则，到 Google 开放 Workspace MCP，工程团队正把重点从生成速度转向自动化验证与跨系统权限合规。',
        items: [
          {
            id: 'th-1-1',
            title: 'Claude Ship 开放 SHIP_RULES.md 声明式放行策略',
            one_liner: '允许团队在仓库根目录定义测试覆盖与风控红线，满足条件自动变基合并。',
            key_metrics: '78% CI 失败 4 分钟自愈',
            useful_for: '独立开发者 / 研发效能团队',
            category: 'AI 实操',
            source_name: 'Anthropic',
            source_url: 'https://www.anthropic.com/',
            article_slug: 'claude-ship-workflow-guide',
            is_new: true,
            round_label: '早间 08:00',
          },
          {
            id: 'th-1-2',
            title: 'Google 开放 Workspace MCP 与 gwscli 个人免费通道',
            one_liner: '无需申请复杂的 OAuth 审核，本地 Agent 可直接合规读写 Gmail、Drive 与日历。',
            key_metrics: '8 款应用 · 日免费 5000 次',
            useful_for: '个人效率极客 / MCP 开发者',
            category: '产品发布',
            source_name: 'Google Developers',
            source_url: 'https://developers.google.com/',
            article_slug: 'google-workspace-mcp-gwscli',
            is_new: true,
            round_label: '早间 08:00',
          },
        ],
      },
      {
        id: 'seed-thread-2',
        title: '多模态与推理成本同步进入「十分之一」周期',
        category: '产品发布',
        summary:
          '视频生成与语音模型不约而同把价格打到上一代旗舰的 5%–10%，让 24 小时常驻型 Agent 与批量商业视觉生产真正具备算账空间。',
        items: [
          {
            id: 'th-2-1',
            title: 'Sand.ai MAGI-2 视频模型推理成本压至闭源方案 1/10',
            one_liner: '采用自回归分块扩散架构，预训练涌现自动分镜与解数独能力，即将开源基础权重。',
            key_metrics: '1080p 成本 1/10 · 即将开源',
            useful_for: '视频创作团队 / 多模态研究者',
            category: '产品发布',
            source_name: 'Sand.ai',
            source_url: 'https://sand.ai/',
            article_slug: 'sand-ai-magi-2-video-model',
            is_new: false,
            round_label: '早间 08:00',
          },
          {
            id: 'th-2-2',
            title: '微软 MAI 七款模型上线：实时语音每分钟低至 $0.01',
            one_liner: '主打企业 Agent 常驻场景，编程性能达旗舰 96% 而促销期成本仅 5%。',
            key_metrics: '语音 $0.01/分 · 成本 5%',
            useful_for: '企业 AI 架构师 / 客服产品经理',
            category: '产品发布',
            source_name: 'Microsoft AI',
            source_url: 'https://microsoft.ai/',
            article_slug: 'microsoft-mai-seven-models-voice',
            is_new: false,
            round_label: '早间 08:00',
          },
        ],
      },
    ];

    const sampleQuickItems = [
      {
        id: 'qk-1',
        title: 'Midjourney Niji 8 上线：速度翻倍，结构化对象编辑替代 cref',
        one_liner: '支持上传三视图多角度锁脸，并允许线稿与材质分离替换。',
        key_metrics: '出图提速 2× · 锁脸更稳',
        useful_for: '插画师 / 商业视觉设计',
        category: '商业视觉实战',
        source_name: 'Midjourney',
        source_url: 'https://www.midjourney.com/',
        article_slug: 'midjourney-niji-8-release',
        is_new: true,
      },
      {
        id: 'qk-2',
        title: 'Anthropic 推出 Claude「安装为应用」，对话工具一键变桌面端',
        one_liner: '免打包签名、免填 API Key，直接在授权目录读写本地文件。',
        key_metrics: '支持 macOS / Windows',
        useful_for: '非技术创作者 / 效率工具爱好者',
        category: '产品发布',
        source_name: 'Anthropic',
        source_url: 'https://www.anthropic.com/',
        article_slug: 'claude-install-as-app-desktop',
        is_new: true,
      },
      {
        id: 'qk-3',
        title: 'Anthropic 58 家企业访谈：只买账号不改流程几乎无 ROI',
        one_liner: '67% 受访企业缩减初级标准化招聘，高回报全部来自重构跨部门交接点。',
        key_metrics: '58 家样本 · 处理时长 19→3.5 分',
        useful_for: '企业管理者 / FDE 顾问',
        category: '研究解读',
        source_name: 'Anthropic Research',
        source_url: 'https://www.anthropic.com/research',
        article_slug: 'anthropic-enterprise-ai-58-interviews',
        is_new: false,
      },
      {
        id: 'qk-4',
        title: 'Hugging Face 发布轻量级 Agent 评测基准框架',
        one_liner: '支持一键复现多步工具调用成功率与 Token 账单统计，覆盖 40+ 开源权重。',
        key_metrics: 'Apache 2.0 · 40+ 模型',
        useful_for: '算法工程师 / 评测团队',
        category: '研究解读',
        source_name: 'Hugging Face Blog',
        source_url: 'https://huggingface.co/blog',
        is_new: true,
      },
      {
        id: 'qk-5',
        title: 'GitHub 开源项目 browser-use 周星暴涨，支持无头多标签并行',
        one_liner: '将 DOM 语义树压缩 60%，大幅降低浏览器 Agent 的上下文 Token 消耗。',
        key_metrics: 'Token 降 60% · MIT 协议',
        useful_for: '自动化开发者 / RPA 团队',
        category: 'AI 实操',
        source_name: 'GitHub Trending AI',
        source_url: 'https://github.com/trending',
        is_new: true,
      },
      {
        id: 'qk-6',
        title: '国内多家云厂商同步下调长上下文缓存命中计费',
        one_liner: '针对 128K 以上重复系统提示词与知识库前缀，缓存命中价格统一降至原价 10%。',
        key_metrics: '缓存价 1 折 · 128K+',
        useful_for: 'RAG 与客服应用团队',
        category: '商业动态',
        source_name: '机器之心',
        source_url: 'https://www.jiqizhixin.com/',
        is_new: false,
      },
      {
        id: 'qk-7',
        title: 'Notion 团队公开内部 AI Skills 知识工厂防过期机制',
        one_liner: '给每篇 SOP 文档绑定代码库与负责人心跳检测，超期未确认自动降权。',
        key_metrics: '文档失效率降 71%',
        useful_for: '知识管理 / 产品运营',
        category: '深度',
        source_name: 'Notion',
        source_url: 'https://www.notion.so/blog',
        article_slug: 'notion-team-ai-skills-factory',
        is_new: false,
      },
      {
        id: 'qk-8',
        title: 'Simon Willison 实测本地小模型离线运行结构化 JSON 提取',
        one_liner: '在 16GB 内存 MacBook 上，4B 量化模型已能稳定完成日常网页元数据清洗。',
        key_metrics: '4B 量化 · 16GB 内存可跑',
        useful_for: '个人开发者 / 本地 AI 玩家',
        category: '洞察',
        source_name: 'Simon Willison',
        source_url: 'https://simonwillison.net/',
        is_new: false,
      },
    ];

    const sampleRounds = [
      { label: '下午 16:30', updated_at: `${latestBrief.brief_date} 16:30:00`, added_count: 5 },
      { label: '早间 08:00', updated_at: `${latestBrief.brief_date} 08:00:00`, added_count: 11 },
    ];

    db.prepare(
      'UPDATE daily_briefs SET threads = ?, quick_items = ?, rounds = ?, scanned_count = ? WHERE id = ?'
    ).run(
      JSON.stringify(sampleThreads),
      JSON.stringify(sampleQuickItems),
      JSON.stringify(sampleRounds),
      148,
      latestBrief.id
    );
  }
}

export function seedDatabase(force = false): void {
  initSchema();

  const existing = db.prepare('SELECT COUNT(*) as c FROM articles').get() as { c: number };
  if (existing.c > 0 && !force) {
    backfillRichEditorialFields();
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM notes;
      DELETE FROM reading_history;
      DELETE FROM bookmarks;
      DELETE FROM ask_logs;
      DELETE FROM inquiries;
      DELETE FROM subscriptions;
      DELETE FROM studio_products;
      DELETE FROM inspirations;
      DELETE FROM podcasts;
      DELETE FROM topics;
      DELETE FROM weekly_issues;
      DELETE FROM daily_briefs;
      DELETE FROM articles;
      DELETE FROM users;
      DELETE FROM site_settings;
    `);
  }

  // 1. Site settings
  const defaultSettings: Record<string, string> = {
    site_name: 'Diulire.AI',
    site_subtitle: 'Diulire · AI 解读站',
    tagline: '每天替你读完全球 AI，再陪你把它用起来。',
    motto: '真实为底 · 讲透为骨 · 人话为形 · 朋友感为声',
    monthly_price_usd: '6.99',
    yearly_price_usd: '59',
    yearly_price_cny: '440',
    announcement: 'Diulire.AI v1 正式上线：每日 AI 解读、免费日报、双人播客与站内问答全面开放。',
    daily_send_time: '每晚 20:00',
  };
  const upsertSetting = db.prepare(
    `INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))`
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    upsertSetting.run(k, v);
  }

  // 2. Users
  const adminHash = bcrypt.hashSync('admin123456', 10);
  const memberHash = bcrypt.hashSync('member123456', 10);
  const readerHash = bcrypt.hashSync('reader123456', 10);

  const insertUser = db.prepare(
    `INSERT OR IGNORE INTO users (email, password_hash, name, role, membership_tier, membership_expires_at, ask_quota_used)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertUser.run('admin@diulire.ai', adminHash, 'Diulire 主编', 'admin', 'yearly', '2027-11-26', 2);
  insertUser.run('member@diulire.ai', memberHash, '林知远', 'user', 'yearly', '2027-10-01', 4);
  insertUser.run('reader@diulire.ai', readerHash, '陈思羽', 'user', 'free', null, 1);

  // 3. Articles (16 rich editorial articles across categories and dates)
  const articlesData = [
    {
      slug: 'claude-ship-workflow-guide',
      issue_no: 1910,
      title: 'Claude Ship 指南：自动完成从代码检查、自动改错到按规则放行的全流程',
      subtitle: '不用等管理员拍板，个人开发者自己跑几条命令就能把 CI 收尾交给 Agent',
      summary:
        '代码提交审阅后，测试挂掉、主干冲突、零碎评论最容易打断思路——不用等管理员拍板，个人开发者自己跑几条命令就能把这些收尾交给 Claude Ship。',
      category: 'AI 实操',
      tags: ['Claude Code', 'Claude Ship', 'Code Review', '自动化发布'],
      source_name: 'Anthropic',
      source_url: 'https://www.anthropic.com/',
      cover_image: '/images/hero-editorial.jpg',
      read_minutes: 13,
      is_featured: 1,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '21:03',
      podcast_audio_url: '',
      views_count: 14820,
      published_at: '2026-11-25 09:30:00',
      content_md: `## 为什么「写完代码」和「成功上线」之间隔着最耗神的 2 小时

很多开发者最近都有同感：用 AI 写完一个功能只要 15 分钟，但提交 PR 之后，真正让人烦躁的才刚开始——CI 里某个边界单测挂了、同事留了三条命名建议、主干分支又合进了新提交导致冲突。

**Claude Ship** 解决的正是这段「交接上线」的最后一公里。它不是又一个聊天窗口，而是一套可以挂在仓库规则里的自动化放行流水线。

### 核心工作流拆解

1. **自动收拢审阅意见**：监听 PR 评论与 CI 失败日志，自动分类「必须修改」「风格建议」「误报」。
2. **沙箱内自愈修复**：拉取最新 \`main\` 分支，自动解决常见冲突、补齐缺失测试并本地重跑验证。
3. **按规则自动放行**：当测试全绿、核心路径风险评分低于阈值、且满足仓库定义的 \`SHIP_RULES.md\` 时，自动标记 Ready 并完成合并。

\`\`\`bash
# 在项目根目录初始化 Ship 规则
claude ship init --policy strict

# 托管当前 PR，直到测试通过并满足合并条件
claude ship watch --pr 418 --auto-rebase
\`\`\`

### 哪些团队最适合先用起来？

- **独立开发者 / 小团队**：一个人维护多端代码（如 Web + Admin + Server），最怕被零碎 CI 报错打断心流。
- **高频迭代的前端与工具库团队**：把格式检查、类型回归和截图对比交给 Ship，人类评审者只看架构与产品意图。

### Diulire 实测观察

我们在一个包含 120 个端到端测试的 monorepo 上试跑了一周：**78% 的常规 CI 失败可以在 4 分钟内自动修好并重跑通过**。真正需要人工介入的，几乎全部集中在「需求本身有歧义」的场景——而这恰恰是最值得人花时间的地方。`,
      bilingual_blocks: [
        {
          en: 'Writing code with AI has become dramatically faster, yet shipping code safely still stalls on fragmented review comments, flaky CI jobs, and trivial merge conflicts.',
          zh: '用 AI 写代码已经快得多，但安全地把代码交付上线，仍然经常卡在零碎的评审意见、偶发失败的 CI 任务和琐碎的合并冲突上。',
        },
        {
          en: 'Claude Ship introduces a declarative release loop: define guardrails once in SHIP_RULES.md, and let the agent rebase, patch failing assertions, and report only ambiguous architectural decisions back to humans.',
          zh: 'Claude Ship 引入了一套声明式发布闭环：在 SHIP_RULES.md 中一次写清安全护栏，剩下的变基、修复失败断言交给 Agent 自动完成，只把真正有歧义的架构决策交还给人拍板。',
        },
      ],
    },
    {
      slug: 'sand-ai-magi-2-video-model',
      issue_no: 1909,
      title: 'Sand.ai 发布 MAGI-2 视频模型：平替高端闭源模型，价格仅为其 1/10，即将开源',
      subtitle: '预训练阶段涌现出解数独与古装戏自动分镜能力，美学微调反而削弱了推理泛化',
      summary:
        '这回看点不只是画质升级：团队在预训练里意外测出它能自己解数独、给古装戏分镜，可一做美学微调，这些本事反而变弱了。',
      category: '产品发布',
      tags: ['视频生成', 'MAGI-2', '开源模型', '世界模型'],
      source_name: 'Sand.ai',
      source_url: 'https://sand.ai/',
      cover_image: '/images/weekly-cover.jpg',
      read_minutes: 9,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 11240,
      published_at: '2026-11-25 08:40:00',
      content_md: `## 十分之一的价格，换来怎样的视频一致性？

Sand.ai 发布的 **MAGI-2** 采用自回归分块扩散架构，把 10 秒 1080p 视频的推理成本压到了主流闭源商业模型的 **1/10**，并宣布将在两周内放出基础权重与推理脚本。

### 最值得留意的发现：美学微调的「智商税」

技术报告里最耐人寻味的一节，不是基准测试跑分，而是团队对后训练阶段的诚实复盘：

- 在纯大规模视频预训练结束时，MAGI-2 展现出惊人的隐式规划能力——给它半张数独棋盘，它能一格格「画」出正确答案；给一段剧本，它能自然切出远景、中景、反打镜头。
- 但为了迎合排行榜偏好加入高强度美学 SFT 后，模型画风更讨喜，跨镜头的物理因果和逻辑推理反而掉分 18%。

> **Diulire 划重点**：这和语言模型早期「过度 RLHF 导致创造力坍缩」如出一辙。下一步视频模型的竞争，核心不再是单帧有多像电影剧照，而是如何保住预训练涌现出的世界常识。`,
      bilingual_blocks: [
        {
          en: 'During base pretraining, MAGI-2 exhibited emergent multi-step visual reasoning—including storyboard pacing and visual puzzle completion—at roughly one-tenth the serving cost.',
          zh: '在基础预训练阶段，MAGI-2 涌现出多步视觉推理能力——包括自动分镜节奏与视觉谜题推演，而推理成本只有同级商业方案的十分之一。',
        },
      ],
    },
    {
      slug: 'midjourney-niji-8-release',
      issue_no: 1908,
      title: 'Midjourney 发布 Niji 8：历代最快的二次元模型，编辑功能接替角色参考 cref',
      subtitle: '不再在「灵感发散」与「角色不走样」之间二选一',
      summary:
        '做二次元创作总卡在两难里：想找新灵感时画风打不开，定好角色后换个场景又变了脸，这版一次给出了两套解法。',
      category: '产品发布',
      tags: ['Midjourney', 'Niji 8', '图像生成', '商业视觉'],
      source_name: 'Midjourney',
      source_url: 'https://www.midjourney.com/',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 7,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 9830,
      published_at: '2026-11-25 08:15:00',
      content_md: `## 速度翻倍之外，真正改变工作流的是新编辑层

Niji 8 把单张出图速度压缩到上一代的一半，更重要的是它用全新的**结构化对象编辑**替代了老用户又爱又恨的 \`--cref\` 参数。

### 三处立即可感的升级

1. **多角度角色锁脸**：上传三视图后，换服装、换光影甚至换镜头俯仰角，五官比例和饰品细节不再漂移。
2. **线稿与材质分离**：可以只锁定画面线稿，单独替换赛璐璐、水彩或复古印刷网点风格。
3. **中文提示词理解更直觉**：日常口语化的场景描述也能稳定落地，无需再背诵冗长的英文画质咒语。`,
      bilingual_blocks: [],
    },
    {
      slug: 'claude-install-as-app-desktop',
      issue_no: 1907,
      title: 'Anthropic 推出 Claude「安装为应用」：对话生成的工具直接变 Mac 和 Windows 桌面软件',
      subtitle: '无需打包签名，也不用填 API 密钥，点一下就能进程序坞并读写本地文件',
      summary:
        '无需打包签名，也不用填 API 密钥，你在对话里让 Claude 写出的小工具，点一下就能落进电脑程序坞，像原生软件一样常驻待命。',
      category: '产品发布',
      tags: ['Anthropic', '桌面应用', 'Artifacts', '个人软件'],
      source_name: 'Anthropic',
      source_url: 'https://www.anthropic.com/',
      cover_image: '/images/hero-editorial.jpg',
      read_minutes: 7,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 12560,
      published_at: '2026-11-25 07:50:00',
      content_md: `## 一次性软件时代，终于跨过了「打包分发」门槛

以前在对话里生成了一个顺手的发票整理器或播客剪辑面板，关掉网页就找不到了；真想做成桌面软件，还要折腾 Electron、签名证书和本地权限。

现在只要点一下右上角的 **「安装为应用」**，这个交互工具就会被封装为轻量级系统容器：
- 自动出现在 macOS 菜单栏 / 程序坞或 Windows 开始菜单
- 在用户明确授权的目录下读写本地文件（例如你的「下载」或「素材」文件夹）
- 复用现有登录态调用模型，无需手动申请和配置 API Key。`,
      bilingual_blocks: [],
    },
    {
      slug: 'google-workspace-mcp-gwscli',
      issue_no: 1906,
      title: 'Google 正式开放 Workspace MCP 与命令行工具 gwscli：8 款应用免费日调用 5000 次',
      subtitle: '个人模式一键免审核，Agent 终于有了官方合规通道读邮件、翻云盘、排日程',
      summary:
        'Claude Code、Codex 这类 Agent 终于有了 Google 官方的路子读你的 Gmail、翻云盘、往日历里排会，普通个人账号也能用。',
      category: '产品发布',
      tags: ['Google Workspace', 'MCP', 'gwscli', '办公自动化'],
      source_name: 'Google Developers',
      source_url: 'https://developers.google.com/',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 10,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 10910,
      published_at: '2026-11-25 07:30:00',
      content_md: `## 告别折腾 OAuth 审核屏幕

过去想让本地 AI 助手帮你看一眼 Gmail 或整理 Google Drive，光是在 Google Cloud 控制台配置 OAuth 同意屏幕就能劝退九成非专业开发者。

**Workspace MCP + gwscli** 把整个接入流程缩成两条命令：

\`\`\`bash
# 登录个人模式（免提交应用审核，默认日额度 5000 次）
gwscli auth login --personal

# 启动本地 MCP Server 供 Claude Code / Cursor / Codex 调用
gwscli mcp serve --scopes gmail,calendar,drive,docs
\`\`\`

涵盖 Gmail、Calendar、Drive、Docs、Sheets、Slides、Tasks、Meet 共 8 款核心应用，且细粒度只读/写入权限可以按需开关。`,
      bilingual_blocks: [],
    },
    {
      slug: 'anthropic-enterprise-ai-58-interviews',
      issue_no: 1905,
      title: 'Anthropic 发布 58 家企业 AI 访谈报告：三分之二缩减招聘，高回报靠改分工与流程',
      subtitle: 'AI 进了公司到底是帮着多赚钱还是在砍饭碗？一线访谈给出冷静答案',
      summary:
        'AI 进了公司，到底是帮着多赚钱，还是在砍饭碗？Anthropic 去 58 家企业客户里从老板问到一线员工，答案既不是「大裁员」，也不是「没影响」。',
      category: '研究解读',
      tags: ['企业 AI 化', '组织变革', '行业报告', '生产力'],
      source_name: 'Anthropic Research',
      source_url: 'https://www.anthropic.com/research',
      cover_image: '/images/weekly-cover.jpg',
      read_minutes: 16,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '26:50',
      podcast_audio_url: '',
      views_count: 13400,
      published_at: '2026-11-25 07:00:00',
      content_md: `## 买账号发给全员，为什么大多只省出「每人每天 20 分钟」？

报告访谈了 58 家已经深度部署 AI 超过一年的企业，横跨 SaaS、金融、医疗与制造业，最扎心的结论就一句话：**只买工具不改流程的公司，几乎都在原地打转；真正拿到 3 倍以上 ROI 的公司，全都在重新设计岗位交接点。**

### 三个最关键的量化发现

1. **招聘结构变化**：67% 的受访企业放缓或缩减了初级标准化岗位招聘，同时增加了「懂业务 + 会编排 Agent」的复合型角色预算。
2. **高回报集中在「跨系统交接」**：而不是单个员工写周报更快——例如客服工单自动核验订单并起草退款方案，把平均处理时长从 19 分钟降到 3.5 分钟。
3. **验证机制决定上限**：能把 AI 用进核心产线的团队，都建立了清晰的验收清单与抽检闭环。`,
      bilingual_blocks: [
        {
          en: 'Across 58 enterprise deployments, buying seat licenses alone rarely moved top-line metrics. Teams seeing outsized returns redesigned handoffs between departments around agentic workflows.',
          zh: '在 58 家企业落地样本中，单纯采购人头账号几乎很难撬动核心业务指标；真正拿到超额回报的团队，都围绕 Agent 工作流重构了跨部门的交接环节。',
        },
      ],
    },
    {
      slug: 'microsoft-mai-seven-models-voice',
      issue_no: 1904,
      title: '微软发布七款 MAI 模型：编程拿到旗舰 96% 成绩，促销价成本只要 5%',
      subtitle: '不拼跑分榜单第一，拼企业 Agent 24 小时常驻也付得起的账单',
      summary:
        '微软这次不拼谁最聪明：它要的是企业 Agent 24 小时开着也付得起的账单，再加一份能归你自己的语音与多模态底座。',
      category: '产品发布',
      tags: ['Microsoft', 'MAI', '语音模型', '性价比'],
      source_name: 'Microsoft AI',
      source_url: 'https://microsoft.ai/',
      cover_image: '/images/weekly-cover.jpg',
      read_minutes: 10,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '19:46',
      podcast_audio_url: '',
      views_count: 15890,
      published_at: '2026-11-24 18:00:00',
      content_md: `## 当推理成本降到 5%，很多「不划算」的 Agent 场景突然成立了

本周最震动企业开发者的消息来自微软：一次性端出七款自研 **MAI 系列模型**，覆盖编程、实时语音、图像编辑与轻量路由。

- **MAI-Code**：在 SWE 实战基准上拿到顶级闭源旗舰 96% 的通过率，而按当前企业促销价折算，Token 成本仅约 5%。
- **MAI-Realtime 1 语音模型**：每分钟低至 $0.01 起，口头逻辑推理准确率达到 98.9%，每小时成本仅为上一代实时语音 API 的八分之一。

这意味着以前只敢用在「高客单价 VIP 客服」上的全双工语音 Agent，现在可以大面积铺进普通售后、预约回访和内部培训。`,
      bilingual_blocks: [],
    },
    {
      slug: 'a16z-agent-shopping-b2a',
      issue_no: 1903,
      title: 'a16z 公开 1.1 万次 Agent 购物测试：流量入口正从「人眼搜索」转向「机器读取 + 交易闭环」',
      subtitle: '当买家变成 AI 助手，传统详情页与弹窗优惠券全都会失效',
      summary:
        '流量入口正在发生十年一遇的迁移：当 1.1 万次购物决策交给 AI Agent 完成，决定谁能成交的不再是首图有多吸睛，而是结构化参数与履约可靠性。',
      category: '商业动态',
      tags: ['a16z', 'B2A 经济', 'Agent 电商', '商业模式'],
      source_name: 'a16z',
      source_url: 'https://a16z.com/',
      cover_image: '/images/hero-editorial.jpg',
      read_minutes: 14,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '30:17',
      podcast_audio_url: '',
      views_count: 8940,
      published_at: '2026-11-24 14:20:00',
      content_md: `## B2A（Business to Agent）经济到底改写了什么？

a16z 模拟了超过 11,000 次真实商品比价与下单流程，让主流 Agent 在开放电商页面中替用户选购日用品、电子配件和差旅机票。

### 商家必须马上补上的三堂课

1. **机器可读的透明规格**：把关键尺寸、退换政策和真实库存写进 Schema / JSON-LD，而不是藏在切碎的长图海报里。
2. **反脆弱的结算接口**：支持标准的 Agent Checkout 协议与明确的价格校验回调，避免验证码和弹窗把合法购买流量挡在门外。
3. **口碑数据结构化**：Agent 极其看重近 90 天的真实差评归因与退货率，刷出来的「好评模板」反而容易被模型识别降权。`,
      bilingual_blocks: [],
    },
    {
      slug: 'langchain-knowledge-factory',
      issue_no: 1902,
      title: 'LangChain 公开「知识工厂」搭法：Agent 干活时标出缺的知识，后台 Agent 定期补进知识库',
      subtitle: '别再指望员工手动维护 Wiki，让工作流自己长出活文档',
      summary:
        '几乎每家公司的内部文档都在过期。LangChain 分享了一套「知识工厂」机制：一线 Agent 遇到盲区就留钩子，夜间巡检 Agent 自动查代码和工单补齐文档。',
      category: '深度',
      tags: ['知识管理', 'LangChain', 'RAG', '企业记忆'],
      source_name: 'LangChain Blog',
      source_url: 'https://blog.langchain.dev/',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 11,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '16:53',
      podcast_audio_url: '',
      views_count: 10210,
      published_at: '2026-11-23 11:00:00',
      content_md: `## 为什么 RAG 检索总是答非所问？八成不是模型笨，是文档早就过时了

LangChain 工程团队把知识库运维拆成「前台消费 + 后台补给」两班倒：

- **前台标记**：每当客服或编程 Agent 在知识库里搜不到答案、被迫向人类求助时，系统自动生成一条 \`knowledge_gap\` 事件。
- **后台采集**：夜间定时任务汇总当天的缺口，对比最新 Git 提交、PR 讨论与已解决工单，起草更新补丁。
- **人工轻审**：负责人在早上花 3 分钟点选「通过 / 驳回」，知识库从此保持日更鲜活。`,
      bilingual_blocks: [],
    },
    {
      slug: 'notion-team-ai-skills-factory',
      issue_no: 1901,
      title: 'Notion 团队 AI 工作指南：100 人各写一份技能，不如 2 人搭一座全队共用的工厂',
      subtitle: '团队提效的分水岭，在于把个人 Prompt 变成版本化、可评测的组织资产',
      summary:
        '团队里总有几个人把 AI 用出花来，其他人却还停留在「帮我润色一段话」。Notion 总结出最有效的破局做法：抽 2 个懂业务的人专职沉淀全队共用的 Skills 工厂。',
      category: '深度',
      tags: ['Notion', 'Skills', '团队协作', 'AI 落地'],
      source_name: 'Notion Engineering',
      source_url: 'https://www.notion.so/blog',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 20,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '44:45',
      podcast_audio_url: '',
      views_count: 16420,
      published_at: '2026-11-22 10:30:00',
      content_md: `## 个人英雄主义撑不起组织级 AI 收益

Notion 内部复盘发现，当 100 名员工各自在私聊窗口里摸索 Prompt 时，90% 的经验会随着对话关闭而流失，且输出口径参差不齐。

他们改为成立 2 人「AI 工艺小组」，把高频工作流（周报汇总、客户访谈提炼、PRD 评审清单、竞品月报）全部封装成带版本控制与回归测试集的内部 Skill，全员一键调用，输出稳定度提升了 4 倍。`,
      bilingual_blocks: [],
    },
    {
      slug: 'claude-code-self-verification-loop',
      issue_no: 1900,
      title: 'Claude Code 团队公开让 AI 自己检查代码的方法：想同时开几十个 Agent 一定要看',
      subtitle: '没有验证闭环，你同时只能开一两个 Agent；有了它，可以并行管几十个',
      summary:
        '没有验证循环，你同时只能开一两个 Claude，因为每份改动都得自己肉眼看；把单测、类型检查和视觉回归接进自检循环后，并行效率完全不同。',
      category: 'AI 实操',
      tags: ['Claude Code', '验证闭环', '多 Agent', '软件工程'],
      source_name: 'Anthropic Engineering',
      source_url: 'https://www.anthropic.com/engineering',
      cover_image: '/images/hero-editorial.jpg',
      read_minutes: 10,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '16:05',
      podcast_audio_url: '',
      views_count: 14120,
      published_at: '2026-11-21 15:10:00',
      content_md: `## 并行调度多 Agent 的第一条铁律：先给它一把自己能读懂的尺子

很多开发者觉得多开几个编程 Agent 反而更累，因为最后自己变成了全职肉眼 Code Reviewer。

### 三层低成本自检护栏

1. **编译与类型门禁**：要求 Agent 每次改完必须跑 \`tsc --noEmit\` 与核心单测，红灯不许交卷。
2. **契约快照测试**：API 返回结构与数据库 Migration 自动对比，防止静默破坏前端。
3. **浏览器自测截图**：前端改动自动启动无头浏览器打开关键路由，检查 Console 报错与布局溢出。`,
      bilingual_blocks: [],
    },
    {
      slug: 'ai-commercial-poster-gap-composition',
      issue_no: 1899,
      title: '别再调暗加金字了：高端商业海报的杂志级高级感，藏在这道「留白缝」里',
      subtitle: '拆解 4 张爆款品牌视觉海报的网格比例、配色权重与可复用提示词模板',
      summary:
        '用 AI 出商业海报最容易踩的坑就是「满屏发光特效 + 黑底金字」。这篇把真正能上杂志封面的分栏留白、三色克制和材质肌理拆开讲透，照着就能出图。',
      category: '商业视觉实战',
      tags: ['商业海报', 'AI 视觉', '提示词模板', '版式设计'],
      source_name: 'Diulire 原创教研',
      source_url: 'https://diulire.ai/tutorials',
      cover_image: '/images/weekly-cover.jpg',
      read_minutes: 8,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 9320,
      published_at: '2026-11-20 12:00:00',
      content_md: `## 为什么你生成的海报总有「塑料 AI 味」？

核心原因就两个：**信息塞得太满** + **对比色乱飙**。真正高级的商业印刷品，至少把 40% 的版面留给纸张肌理与呼吸感。

### 万能三色克制公式

- **70% 纸感底色**：暖米白 \`#f4f1ea\` 或浅石膏灰 \`#f7f7f8\`，拒绝刺眼纯白与廉价深紫渐变。
- **25% 沉稳主墨色**：炭黑 \`#18181b\` 或深胡桃棕，撑起视觉骨架。
- **5% 高纯度点睛色**：比如一抹玫红 \`#e54873\` 或釉青，全图只出现在最关键的一个视觉锚点上。`,
      bilingual_blocks: [],
    },
    {
      slug: 'agent-four-layer-memory-design',
      issue_no: 1898,
      title: '如何给个人 Agent 设计四层记忆架构：边干边记，夜间通过「复盘整理」越用越懂你',
      subtitle: '把短期对话、工作备忘、长期偏好与事实知识库彻底解耦',
      summary:
        '为什么大多数 AI 聊久了就失忆或胡言乱语？关键在于把所有信息混在一个上下文里。这篇拆解四层记忆架构与夜间压缩整理策略。',
      category: '研究解读',
      tags: ['Agent 记忆', '上下文工程', '个人助手'],
      source_name: 'Diulire 深度拆解',
      source_url: 'https://diulire.ai/topics',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 15,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '25:47',
      podcast_audio_url: '',
      views_count: 11850,
      published_at: '2026-11-19 09:40:00',
      content_md: `## 四层记忆分工模型

1. **会话工作记忆（Working Memory）**：只保留当前任务最近几轮的精确代码与状态。
2. **情景日志（Episodic Log）**：按天记录「做过什么决策、为什么这么选」。
3. **语义知识库（Semantic KB）**：结构化的项目规范、联系人、常用工具手册。
4. **夜间做梦整理（Consolidation）**：每天定时扫描当日日志，剔除过期噪音，把重复出现 3 次以上的习惯升格为长期偏好。`,
      bilingual_blocks: [],
    },
    {
      slug: 'accounting-team-onboard-bot-playbook',
      issue_no: 1897,
      title: '一支财务团队给 AI Bot 办「入职」的全过程：写手册、分级放权、带三周，开票从 24 小时缩到 3 分钟',
      subtitle: '别指望开通权限 AI 就能直接上岗，得像带应届新人一样分阶段放权',
      summary:
        '大家以为给 AI 开通了系统权限它就能干活，这支财务团队发现，必须像带新人一样写操作手册、定审批权限、从旁观实习带到独立上岗。',
      category: 'AI 实操',
      tags: ['Bot 团队', '财务自动化', 'SOP', '分级放权'],
      source_name: '企业落地实录',
      source_url: 'https://diulire.ai/enterprise',
      cover_image: '/images/hero-editorial.jpg',
      read_minutes: 10,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 8760,
      published_at: '2026-11-18 16:30:00',
      content_md: `## 三周「实习转正」路线图

- **第 1 周（影子模式）**：Bot 只读取单据并草拟入账凭证，100% 由资深会计复核，记录所有偏差并写进异常处理手册。
- **第 2 周（小额自动放行）**：金额低于 5,000 元且三单（合同/发票/流水）完全匹配的常规单据自动处理，异常自动升级人工。
- **第 3 周（全面协作 + 抽检）**：开票平均耗时从 24 小时降至 3 分钟，错误率低于人工基线 0.2%。`,
      bilingual_blocks: [],
    },
    {
      slug: 'openai-gpt-prompting-subagents',
      issue_no: 1896,
      title: '旗舰模型最新提示词指南：能拆开的活交给子 Agent，精简 AGENTS.md 只写代码里推不出来的事',
      subtitle: '把冗长说明书删掉一半，模型执行准确率反而上升了 22%',
      summary:
        '越长的系统提示词往往越容易让模型顾此失彼。这份官方实操指南讲清了什么时候该拆子 Agent，以及如何写出干净克制的项目规则文件。',
      category: 'AI 实操',
      tags: ['提示词工程', 'AGENTS.md', '子 Agent'],
      source_name: 'OpenAI Guide',
      source_url: 'https://platform.openai.com/',
      cover_image: '/images/topic-agents.jpg',
      read_minutes: 8,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 0,
      podcast_duration: '',
      podcast_audio_url: '',
      views_count: 9120,
      published_at: '2026-11-17 11:20:00',
      content_md: `## 写好 AGENTS.md 的三条减法原则

1. **代码里能直接看到的，别重复写**：目录结构、已有的 Lint 规则模型读文件就能懂。
2. **只写「反直觉约束」与「历史踩坑」**：例如「支付回调必须幂等，不要改旧表字段名」。
3. **复杂调研交给独立子 Agent**：避免把 50 个搜索结果塞进主对话上下文里污染决策。`,
      bilingual_blocks: [],
    },
    {
      slug: 'voice-ai-full-duplex-era',
      issue_no: 1895,
      title: '深度观察：当全双工语音模型延迟压进 80 毫秒，人机交互为什么会迎来「去屏幕化」拐点？',
      subtitle: '会附和、会让话、会打断，语音不再是文字转语音的拼接品',
      summary:
        '过去一年最被低估的突破不是文本跑分，而是原生全双工语音：延迟低于人类反应阈值后，交互从「对讲机回合制」变成了真正的自然交谈。',
      category: '洞察',
      tags: ['全双工语音', '交互范式', '硬件趋势'],
      source_name: 'Diulire 深度观察',
      source_url: 'https://diulire.ai/jiedu',
      cover_image: '/images/weekly-cover.jpg',
      read_minutes: 12,
      is_featured: 0,
      is_verified: 1,
      has_podcast: 1,
      podcast_duration: '22:15',
      podcast_audio_url: '',
      views_count: 7940,
      published_at: '2026-11-16 10:00:00',
      content_md: `## 从「对讲机」到「面对面」

传统语音助手走的是 \`ASR → LLM → TTS\` 三段串联，动辄 1.5 秒以上的停顿让你时刻意识到对面是机器。

新一代端到端全双工语音模型直接把声学特征和语义理解放进同一套权重里：
- 延迟压到 **65–80ms**，比人类眨眼还快
- 能听出你的犹豫、笑声与打断意图
- 在驾驶、做饭、散步和客服通话等「无屏场景」中体验质变。`,
      bilingual_blocks: [],
    },
  ];

  const insertArticle = db.prepare(`
    INSERT INTO articles (
      slug, issue_no, title, subtitle, summary, content_md, bilingual_blocks,
      category, tags, source_name, source_url, cover_image, read_minutes,
      is_featured, is_verified, has_podcast, podcast_duration, podcast_audio_url,
      status, views_count, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)
  `);

  const articleIdsBySlug: Record<string, number> = {};
  for (const a of articlesData) {
    const result = insertArticle.run(
      a.slug,
      a.issue_no,
      a.title,
      a.subtitle,
      a.summary,
      a.content_md,
      JSON.stringify(a.bilingual_blocks),
      a.category,
      JSON.stringify(a.tags),
      a.source_name,
      a.source_url,
      a.cover_image,
      a.read_minutes,
      a.is_featured,
      a.is_verified,
      a.has_podcast,
      a.podcast_duration,
      a.podcast_audio_url,
      a.views_count,
      a.published_at
    );
    articleIdsBySlug[a.slug] = Number(result.lastInsertRowid);
  }

  // 4. Daily Briefs
  const dailyBriefsData = [
    {
      brief_date: '2026-11-26',
      headline: 'Claude Ship 把代码放行自动化了；视频模型价格打到 1/10；Workspace 官方 MCP 开放个人免费用',
      intro:
        'Diulire 每天早上读完当天的全部全球 AI 线索，挑出最值得关注的 5 件事写成「我的日报」：每条一句话、关键数字、对谁有用，附原文与站内深读。',
      items: [
        {
          id: 'd-26-1',
          title: 'Claude Ship 正式开放：PR 评审修错到自动放行全托管',
          one_liner: '把 CI 报错修复、主干变基和零碎评论收尾打包成规则驱动流水线。',
          key_metrics: '实测 78% 常规 CI 失败可在 4 分钟内自愈通过',
          useful_for: '独立开发者、全栈团队、每天被 PR 琐事打断心流的工程师',
          category: 'AI 实操',
          source_name: 'Anthropic',
          source_url: 'https://www.anthropic.com/',
          article_slug: 'claude-ship-workflow-guide',
        },
        {
          id: 'd-26-2',
          title: 'Sand.ai 发布 MAGI-2 视频模型，推理成本仅为闭源旗舰 1/10',
          one_liner: '预训练涌现出解数独和自动分镜能力，两周内开源基础权重。',
          key_metrics: '10 秒 1080p 成本降 90% · 美学 SFT 会让逻辑推理掉分 18%',
          useful_for: 'AI 视频创作者、广告短片工作室、开源视频模型研究者',
          category: '产品发布',
          source_name: 'Sand.ai',
          source_url: 'https://sand.ai/',
          article_slug: 'sand-ai-magi-2-video-model',
        },
        {
          id: 'd-26-3',
          title: 'Google 开放 Workspace MCP 与命令行工具 gwscli',
          one_liner: '个人账号一键免审核接入 Gmail / Drive / 日历等 8 款应用。',
          key_metrics: '免费日调用 5,000 次 · 覆盖 8 款核心办公应用',
          useful_for: '用 Claude Code / Cursor / Codex 搭建个人助理的效率玩家',
          category: '产品发布',
          source_name: 'Google Developers',
          source_url: 'https://developers.google.com/',
          article_slug: 'google-workspace-mcp-gwscli',
        },
        {
          id: 'd-26-4',
          title: 'Midjourney 发布 Niji 8：历代最快，新编辑层接替 cref',
          one_liner: '生成速度翻倍，多角度角色锁脸与线稿材质分离终于稳定。',
          key_metrics: '出图速度提速 2x · 支持三视图角色一致性锁定',
          useful_for: '二次元插画师、游戏概念设计、品牌 IP 运营',
          category: '产品发布',
          source_name: 'Midjourney',
          source_url: 'https://www.midjourney.com/',
          article_slug: 'midjourney-niji-8-release',
        },
        {
          id: 'd-26-5',
          title: 'Anthropic 58 家企业 AI 访谈：高回报来自重构分工而非单点提速',
          one_liner: '三分之二企业收紧初级岗招聘，真正拿到 3 倍 ROI 的都在改跨部门交接。',
          key_metrics: '58 家企业样本 · 67% 调整招聘结构 · 工单耗时 19 分→3.5 分',
          useful_for: '企业负责人、业务主管、推进企业 AI 化的数字化团队',
          category: '研究解读',
          source_name: 'Anthropic Research',
          source_url: 'https://www.anthropic.com/research',
          article_slug: 'anthropic-enterprise-ai-58-interviews',
        },
      ],
    },
    {
      brief_date: '2026-11-25',
      headline: '微软七款 MAI 模型把企业账单打穿；a16z 实测 1.1 万次 Agent 购物',
      intro: '昨天的重点集中在「算力性价比」与「B2A 商业入口迁移」，语音和代码推理价格双双迎来拐点。',
      items: [
        {
          id: 'd-25-1',
          title: '微软一次性发布七款 MAI 自研模型',
          one_liner: '编程模型达到旗舰 96% 水准，语音模型每分钟低至 $0.01。',
          key_metrics: '编程成本 5% · 语音口头推理 98.9%',
          useful_for: '评估企业级大模型账单的 CTO 与语音 Agent 创业者',
          category: '产品发布',
          source_name: 'Microsoft AI',
          source_url: 'https://microsoft.ai/',
          article_slug: 'microsoft-mai-seven-models-voice',
        },
        {
          id: 'd-25-2',
          title: 'a16z 公开 1.1 万次 Agent 购物测试报告',
          one_liner: '电商页面如果只给「人眼」看、不给「机器」读，正在流失新一代交易流量。',
          key_metrics: '11,000+ 实测订单 · 结构化 Schema 显著提升成交率',
          useful_for: '品牌电商、SaaS 增长团队、支付基础设施开发者',
          category: '商业动态',
          source_name: 'a16z',
          source_url: 'https://a16z.com/',
          article_slug: 'a16z-agent-shopping-b2a',
        },
        {
          id: 'd-25-3',
          title: 'Claude「安装为应用」：对话生成工具一键变桌面原生软件',
          one_liner: '支持进菜单栏、授权读写本地文件，无需打包签名和配置 API Key。',
          key_metrics: '支持 macOS / Windows · 零配置即装即用',
          useful_for: '想把日常小工具沉淀成桌面常驻应用的所有个人用户',
          category: '产品发布',
          source_name: 'Anthropic',
          source_url: 'https://www.anthropic.com/',
          article_slug: 'claude-install-as-app-desktop',
        },
      ],
    },
    {
      brief_date: '2026-11-24',
      headline: 'LangChain 公开活文档「知识工厂」；Notion 拆解 2 人如何赋能 100 人团队',
      intro: '今天聚焦组织级 AI 落地：怎么解决知识库过期与团队提示词各自为战。',
      items: [
        {
          id: 'd-24-1',
          title: 'LangChain「知识工厂」：让 Agent 在干活中自动修补过期文档',
          one_liner: '前台标出知识缺口，后台 Agent 夜间查代码与工单自动提 PR 补全。',
          key_metrics: '每日仅需 3 分钟人工轻审',
          useful_for: '研发效能团队、企业知识库与客服机器人负责人',
          category: '深度',
          source_name: 'LangChain',
          source_url: 'https://blog.langchain.dev/',
          article_slug: 'langchain-knowledge-factory',
        },
        {
          id: 'd-24-2',
          title: 'Notion 团队 AI 指南：2 人技能工厂胜过 100 人各自摸索',
          one_liner: '把最佳实践做成带回归评测的共享 Skills，输出稳定度提升 4 倍。',
          key_metrics: '稳定度 4x · 覆盖周报/PRD/客户访谈',
          useful_for: '产品、运营与工程团队负责人',
          category: '深度',
          source_name: 'Notion',
          source_url: 'https://www.notion.so/blog',
          article_slug: 'notion-team-ai-skills-factory',
        },
      ],
    },
  ];

  const insertDaily = db.prepare(
    `INSERT INTO daily_briefs (brief_date, headline, intro, items, status) VALUES (?, ?, ?, ?, 'published')`
  );
  for (const d of dailyBriefsData) {
    insertDaily.run(d.brief_date, d.headline, d.intro, JSON.stringify(d.items));
  }

  // 5. Weekly Issues
  const allArticleIds = Object.values(articleIdsBySlug);
  const insertWeekly = db.prepare(`
    INSERT INTO weekly_issues (
      issue_number, code, date_range, headline, summary, cover_article_id,
      must_read_ids, article_ids, active_days, status, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)
  `);

  insertWeekly.run(
    47,
    'W47',
    '2026 年 11 月 16 日 – 22 日',
    '这一周，语音模型又便宜又像人。',
    '微软 MAI Realtime 1 语音模型每分钟 0.01 美元起，成本约为上一代旗舰的八分之一；编程与视频模型同步开启成本腰斩周期；企业落地从「买账号」转向「改流程与验证闭环」。',
    articleIdsBySlug['microsoft-mai-seven-models-voice'],
    JSON.stringify([
      articleIdsBySlug['claude-code-self-verification-loop'],
      articleIdsBySlug['notion-team-ai-skills-factory'],
      articleIdsBySlug['accounting-team-onboard-bot-playbook'],
    ]),
    JSON.stringify(allArticleIds),
    6,
    '2026-11-23 08:00:00'
  );

  insertWeekly.run(
    46,
    'W46',
    '2026 年 11 月 9 日 – 15 日',
    '这一周，Agent 开始学会「自己做验收」。',
    '从代码仓库自检循环到四层记忆架构，AI 工具的重心正在从「能生成」彻底转向「能稳定交付并长期记住上下文」。',
    articleIdsBySlug['claude-ship-workflow-guide'],
    JSON.stringify([
      articleIdsBySlug['agent-four-layer-memory-design'],
      articleIdsBySlug['langchain-knowledge-factory'],
      articleIdsBySlug['openai-gpt-prompting-subagents'],
    ]),
    JSON.stringify(allArticleIds.slice(0, 9)),
    6,
    '2026-11-16 08:00:00'
  );

  insertWeekly.run(
    45,
    'W45',
    '2026 年 11 月 2 日 – 8 日',
    '这一周，B2A 经济与商业视觉进入精细化时代。',
    '当 AI 开始直接替用户挑商品、做海报，粗放的「一键生成」失去竞争力，结构化数据与克制的审美品味重新成为护城河。',
    articleIdsBySlug['a16z-agent-shopping-b2a'],
    JSON.stringify([
      articleIdsBySlug['ai-commercial-poster-gap-composition'],
      articleIdsBySlug['midjourney-niji-8-release'],
      articleIdsBySlug['voice-ai-full-duplex-era'],
    ]),
    JSON.stringify(allArticleIds.slice(4, 12)),
    5,
    '2026-11-09 08:00:00'
  );

  // 6. Topics (专题阅读路线)
  const topicsData = [
    {
      slug: 'build-your-bot-team',
      title: '组织你的 Bot 团队',
      subtitle: '把 Bot 用进真实工作：从写操作手册、按岗分工到建立验收与持续协作。',
      category: '工作与开发',
      steps: ['创建 Bot', '按岗分工', '持续协作'],
      cover_image: '/images/topic-agents.jpg',
      article_ids: [
        articleIdsBySlug['claude-ship-workflow-guide'],
        articleIdsBySlug['claude-code-self-verification-loop'],
        articleIdsBySlug['accounting-team-onboard-bot-playbook'],
        articleIdsBySlug['notion-team-ai-skills-factory'],
      ],
      sort_order: 1,
    },
    {
      slug: 'knowledge-memory-kb',
      title: '让知识被找到、用对',
      subtitle: '告别过时 Wiki 与失忆对话：搭建上下文、四层记忆与会自我更新的知识工厂。',
      category: '知识管理',
      steps: ['上下文工程', '四层记忆', '知识工厂'],
      cover_image: '/images/hero-editorial.jpg',
      article_ids: [
        articleIdsBySlug['langchain-knowledge-factory'],
        articleIdsBySlug['agent-four-layer-memory-design'],
        articleIdsBySlug['openai-gpt-prompting-subagents'],
      ],
      sort_order: 2,
    },
    {
      slug: 'enterprise-ai-fde',
      title: '企业 AI 改造路线图',
      subtitle: '不靠口号和散装培训，从组织判断、单流程试点到整条链路 AI 原生。',
      category: '产品与商业',
      steps: ['组织判断', '流程落地', '公司案例'],
      cover_image: '/images/weekly-cover.jpg',
      article_ids: [
        articleIdsBySlug['anthropic-enterprise-ai-58-interviews'],
        articleIdsBySlug['accounting-team-onboard-bot-playbook'],
        articleIdsBySlug['a16z-agent-shopping-b2a'],
      ],
      sort_order: 3,
    },
    {
      slug: 'commercial-visual-design',
      title: '商业视觉与视频实战',
      subtitle: '从留白构图、角色锁脸到高性价比视频生成，做出能直接商用的视觉成品。',
      category: '视觉创作',
      steps: ['版式克制', '角色一致', '动态成片'],
      cover_image: '/images/weekly-cover.jpg',
      article_ids: [
        articleIdsBySlug['ai-commercial-poster-gap-composition'],
        articleIdsBySlug['midjourney-niji-8-release'],
        articleIdsBySlug['sand-ai-magi-2-video-model'],
      ],
      sort_order: 4,
    },
    {
      slug: 'personal-agent-workspace',
      title: '把个人 Agent 用顺手',
      subtitle: '把对话里的小工具装进桌面程序坞，用官方 MCP 接通邮件、云盘与日历。',
      category: '工作与开发',
      steps: ['接通数据源', '桌面常驻', '日常自动跑'],
      cover_image: '/images/topic-agents.jpg',
      article_ids: [
        articleIdsBySlug['google-workspace-mcp-gwscli'],
        articleIdsBySlug['claude-install-as-app-desktop'],
        articleIdsBySlug['voice-ai-full-duplex-era'],
      ],
      sort_order: 5,
    },
  ];

  const insertTopic = db.prepare(`
    INSERT INTO topics (slug, title, subtitle, category, steps, cover_image, article_ids, sort_order, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published')
  `);
  for (const t of topicsData) {
    insertTopic.run(
      t.slug,
      t.title,
      t.subtitle,
      t.category,
      JSON.stringify(t.steps),
      t.cover_image,
      JSON.stringify(t.article_ids.filter(Boolean)),
      t.sort_order
    );
  }

  // 7. Podcasts
  const podcastsData = [
    {
      episode_no: 292,
      title: 'Anthropic 发布 Claude Ship：解决 AI 写代码很快、但「交接上线」太慢的问题',
      description: '双人深聊：为什么 PR 评审和 CI 修复成了最后一道瓶颈？独立开发者与小团队怎样配好第一份 SHIP_RULES.md。',
      duration: '21:03',
      article_slug: 'claude-ship-workflow-guide',
      is_member_only: 0,
      published_at: '2026-11-25 18:00:00',
    },
    {
      episode_no: 291,
      title: 'a16z 1.1 万次 Agent 购物实测：当流量入口从「人眼」转向「机器读取」',
      description: '传统 SEO 和详情页长图在 Agent 时代为何失灵？中小品牌怎么提前布局 B2A 交易闭环。',
      duration: '30:17',
      article_slug: 'a16z-agent-shopping-b2a',
      is_member_only: 0,
      published_at: '2026-11-24 19:00:00',
    },
    {
      episode_no: 290,
      title: 'LangChain「知识工厂」：让 Agent 在干活时自己把过期文档补上',
      description: '拆解前台缺口标记 + 夜间巡检补全机制，为什么这比逼员工写 Wiki 靠谱十倍。',
      duration: '16:53',
      article_slug: 'langchain-knowledge-factory',
      is_member_only: 1,
      published_at: '2026-11-23 18:30:00',
    },
    {
      episode_no: 289,
      title: 'Notion 团队 AI 指南：100 人各写一份提示词，不如 2 人搭一座共享技能工厂',
      description: '深度复盘 Notion 内部推进 AI 提效的真实曲线，如何设立评测集与共享规范。',
      duration: '44:45',
      article_slug: 'notion-team-ai-skills-factory',
      is_member_only: 1,
      published_at: '2026-11-22 17:00:00',
    },
    {
      episode_no: 288,
      title: 'Anthropic 58 家企业访谈：AI 进公司后，哪些岗位最先改变、哪些回报最高？',
      description: '不贩卖焦虑，只看一手数据：为什么「改分工」比「买账号」重要得多。',
      duration: '26:50',
      article_slug: 'anthropic-enterprise-ai-58-interviews',
      is_member_only: 1,
      published_at: '2026-11-21 18:00:00',
    },
    {
      episode_no: 287,
      title: '微软七款 MAI 模型与全双工语音拐点：每分钟 1 美分的实时通话意味着什么',
      description: '聊透推理成本下降 90% 之后，客服、教育和硬件交互将发生哪些新变化。',
      duration: '19:46',
      article_slug: 'microsoft-mai-seven-models-voice',
      is_member_only: 1,
      published_at: '2026-11-20 18:00:00',
    },
  ];
  const insertPodcast = db.prepare(`
    INSERT INTO podcasts (episode_no, title, description, duration, article_slug, audio_url, is_member_only, published_at)
    VALUES (?, ?, ?, ?, ?, '', ?, ?)
  `);
  for (const p of podcastsData) {
    insertPodcast.run(p.episode_no, p.title, p.description, p.duration, p.article_slug, p.is_member_only, p.published_at);
  }

  // 8. Inspirations (灵感库)
  const inspirationsData = [
    {
      title: '把孩子的绘本拍照，变成网页里能随便逛的 3D 世界',
      before_text: '绘本只能一页页翻着看，画里的房间和小镇进不去',
      after_text: '拍照让多模态模型拆空间结构，3D 模型生成资产，Three.js 封装成可漫游网页',
      full_guide_md: `### 怎么做到的（三步拆解）\n\n1. **空间语义拆解**：上传绘本跨页照片，让视觉模型输出房间布局 JSON（主体物体、相对坐标、主色调与光源方向）。\n2. **分件生成轻量 3D 资产**：按清单批量生成低面数 GLB 模型，保持统一手绘贴图风格。\n3. **组装互动漫游网页**：用 Three.js 搭起第一人称点击移动与点击配音解说，孩子在 iPad 浏览器里就能走进去玩。\n\n> 实测整套流程耗时不到 45 分钟，几乎零美术建模门槛。`,
      source_name: '社区实测案例',
      source_url: 'https://diulire.ai/inspirations',
      tags: ['3D 交互', '亲子创意', 'Three.js'],
      is_member_only: 0,
      published_at: '2026-11-25 10:00:00',
    },
    {
      title: 'Agent 直接操作 Photoshop，产出的结果全是可编辑分层',
      before_text: 'AI 生成的海报大多是一张压平的位图，改个标题字都要重画',
      after_text: '开源插件把生图、抠图、文字排版挂到 MCP，Claude Code 直接按层构建 PSD',
      full_guide_md: `### 核心架构\n\n- 安装 Photoshop UXP 本地桥接插件，暴露 \`create_layer\` / \`place_image\` / \`set_text_style\` 等 14 个原子工具。\n- 在 Claude Code 里输入品牌规范与文案，Agent 自动新建背景层、主体抠图层、矢量装饰线与可编辑中文标题层。\n- 设计师接手后可直接微调字距和导出多尺寸投放物料，效率提升 5 倍。`,
      source_name: '设计自动化实验室',
      source_url: 'https://diulire.ai/inspirations',
      tags: ['Photoshop', 'MCP', '商业设计'],
      is_member_only: 1,
      published_at: '2026-11-24 14:00:00',
    },
    {
      title: '让 AI 当苏格拉底式家教：不直接甩答案，只一层层追问到你自己想明白',
      before_text: '用 AI 学新知识，问一句它就回两千字长篇大论，看完其实没记住',
      after_text: '先抛 3 道摸底题把技能切成 6 块按 0–5 级打分，每次只追问卡住你的那一小步',
      full_guide_md: `### 可直接复制的系统设定\n\n\`\`\`text\n你是苏格拉底式导师。不要直接给出完整答案。\n1. 先提 3 个短问题评估我的前置知识，把主题拆成 5 个子技能并打 0-5 分。\n2. 每次只围绕最低分的子技能提一个引导问题，并根据我的回答决定深入还是进入下一关。\n3. 每完成一关，用 2 句话帮我总结成自己的复述笔记。\n\`\`\``,
      source_name: '教育与学习方法',
      source_url: 'https://diulire.ai/inspirations',
      tags: ['学习法', '提示词', '个人成长'],
      is_member_only: 1,
      published_at: '2026-11-23 09:00:00',
    },
    {
      title: '每天早上自动扫描 GitHub Release 与邮件，把和你技术栈相关的变动压成 3 分钟语音',
      before_text: '依赖库升级、安全通告和行业资讯散在十几个群和收件箱里，根本看不过来',
      after_text: '通过 Workspace MCP + GitHub CLI 定时拉取，结合本地 TTS 合成通勤播客',
      full_guide_md: `### 自动化流水线\n\n1. 每天 07:00 Cron 拉取仓库 \`package.json\` 关键依赖的最新 Release Notes 与 Gmail 标签邮件。\n2. 过滤掉无关更新，按「破坏性变更 / 安全修复 / 值得尝试」三档整理稿件。\n3. 推送到私有播客源或 Telegram 语音条，刷牙洗脸时就能听完。`,
      source_name: 'Diulire 工作室自用流',
      source_url: 'https://diulire.ai/inspirations',
      tags: ['工作流', 'MCP', '通勤播客'],
      is_member_only: 1,
      published_at: '2026-11-22 11:30:00',
    },
  ];
  const insertInspiration = db.prepare(`
    INSERT INTO inspirations (title, before_text, after_text, full_guide_md, source_name, source_url, tags, is_member_only, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ins of inspirationsData) {
    insertInspiration.run(
      ins.title,
      ins.before_text,
      ins.after_text,
      ins.full_guide_md,
      ins.source_name,
      ins.source_url,
      JSON.stringify(ins.tags),
      ins.is_member_only,
      ins.published_at
    );
  }

  // 9. Studio Products (Diulire 出品)
  const studioData = [
    {
      name: 'Diulire TypeLab',
      tagline: '你负责写作，它负责杂志级排版',
      description: '面向公众号与长文创作者的 AI 排版桌面应用。内置杂志风、报纸风、极简卡片风与编辑部风，一键复制不走样。',
      platform: 'macOS / Windows',
      badge: '现在就能用',
      url: 'https://diulire.ai/studio',
      status: 'live',
      sort_order: 1,
    },
    {
      name: 'Diulire Desk',
      tagline: '左侧 AI 会话，右侧等待你拍板的决策面板',
      description: '把多 Agent 会话、任务看板、本地文档与可视化预览放进同一套桌面工作空间，关键动作前主动请你确认。',
      platform: 'macOS 14+',
      badge: '可申请内测',
      url: 'https://diulire.ai/studio',
      status: 'beta',
      sort_order: 2,
    },
    {
      name: 'Diulire Hub',
      tagline: '连接 Mac、iPhone 与实体快捷键的个人 AI 中枢',
      description: '在手机或手表上随口说一句想法，自动路由到本地 Mac 宿主执行并把整理好的结果送回桌面。',
      platform: 'Mac 宿主 + iOS',
      badge: '可申请内测',
      url: 'https://diulire.ai/studio',
      status: 'beta',
      sort_order: 3,
    },
    {
      name: '同行记账 TripSplit',
      tagline: '结伴出游多人记账、多币种实时结算',
      description: '拍照识别小票自动拆分 AA 明细，支持离线记录与一键生成结算方案，彻底告别旅行算账头疼。',
      platform: 'iPhone / TestFlight',
      badge: 'TestFlight',
      url: 'https://diulire.ai/studio',
      status: 'live',
      sort_order: 4,
    },
    {
      name: 'Diulire 沉浸式对照阅读',
      tagline: '英文技术博客一键双语对照、划词入书架',
      description: '保留原网页排版呼吸感，一段英文一段自然人话中文，划过的句子自动同步到 Diulire.AI 书架笔记。',
      platform: 'Chrome / Edge 插件',
      badge: '可申请内测',
      url: 'https://diulire.ai/studio',
      status: 'beta',
      sort_order: 5,
    },
    {
      name: '家庭小管家 HomePulse',
      tagline: 'AI 时代的家庭备忘：体检、快递、纪念日与家务协作',
      description: '把家里散落在微信群里的预约单、保修卡和采购清单收进一张安静清晰的家庭面板。',
      platform: 'iPhone / iPad',
      badge: '家庭定制案例',
      url: 'https://diulire.ai/studio',
      status: 'custom',
      sort_order: 6,
    },
  ];
  const insertStudio = db.prepare(`
    INSERT INTO studio_products (name, tagline, description, platform, badge, url, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of studioData) {
    insertStudio.run(s.name, s.tagline, s.description, s.platform, s.badge, s.url, s.status, s.sort_order);
  }

  // 10. Sample Subscriptions, Inquiries, Bookmarks & Notes
  const insertSub = db.prepare(`INSERT OR IGNORE INTO subscriptions (email, plan, status) VALUES (?, ?, 'active')`);
  insertSub.run('linzhiyuan@example.com', 'daily_free');
  insertSub.run('founder@acmelab.cn', 'daily_free');
  insertSub.run('pm.chen@techstudio.io', 'weekly');
  insertSub.run('design.wu@craft.co', 'daily_free');

  const insertInquiry = db.prepare(`
    INSERT INTO inquiries (type, name, contact, company_or_product, message, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertInquiry.run(
    'enterprise',
    '周明远',
    'zhou@horizon-retail.cn',
    '地平线新零售（320人）',
    '希望预约一次企业 AI 化诊断，重点梳理客服售后与商品上架两条流程，看是否适合做 FDE 驻场试点。',
    'new'
  );
  insertInquiry.run(
    'submit_app',
    '苏清扬',
    'wechat: suqingyang_ai',
    'ClipFlow AI 剪辑助手',
    '做了一款面向播客创作者的自动删气口与高光切片桌面工具，已稳定运行 3 个月，希望能提交给 Diulire 实测。',
    'contacted'
  );
  insertInquiry.run(
    'beta',
    '许嘉禾',
    'jiahe.xu@gmail.com',
    'Diulire Desk',
    '每天用 Claude Code 写全栈项目，非常想申请 Diulire Desk 的 macOS 内测名额。',
    'new'
  );

  // Sample bookmark & note for admin/member accounts
  const adminRow = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@diulire.ai') as { id: number };
  if (adminRow) {
    const firstId = articleIdsBySlug['claude-ship-workflow-guide'];
    const secondId = articleIdsBySlug['anthropic-enterprise-ai-58-interviews'];
    db.prepare('INSERT OR IGNORE INTO bookmarks (user_id, article_id) VALUES (?, ?)').run(adminRow.id, firstId);
    db.prepare('INSERT OR IGNORE INTO bookmarks (user_id, article_id) VALUES (?, ?)').run(adminRow.id, secondId);
    db.prepare('INSERT OR IGNORE INTO reading_history (user_id, article_id, progress) VALUES (?, ?, ?)').run(
      adminRow.id,
      firstId,
      100
    );
    db.prepare('INSERT INTO notes (user_id, article_id, quote_text, note_text) VALUES (?, ?, ?, ?)').run(
      adminRow.id,
      secondId,
      '只买工具不改流程的公司，几乎都在原地打转；真正拿到 3 倍以上 ROI 的公司，全都在重新设计岗位交接点。',
      '下周内部评审直接引用这句，重点重构客服与研发之间的工单交接。'
    );
  }
}
