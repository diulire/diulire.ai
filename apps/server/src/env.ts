import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(__dirname, '../../..');

// Node 22.12+ 原生加载 .env，优先加载 server 目录，其次仓库根目录（已存在的系统环境变量不会被覆盖）
const envCandidates = [
  path.join(serverRoot, '.env.local'),
  path.join(serverRoot, '.env'),
  path.join(repoRoot, '.env.local'),
  path.join(repoRoot, '.env'),
];

for (const envPath of envCandidates) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // 忽略格式异常，避免阻断启动
    }
  }
}
