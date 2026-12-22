import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const apiDir = path.join(root, 'app', 'api');
const backupFile = path.join(root, '.apk_api_backup.json');

function collectFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

console.log('📦 Building CroatianBox Static Bundle (out/) for Native Android APK...');

// Crash-recovery check if previous run was interrupted
if (fs.existsSync(backupFile)) {
  const prev = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  for (const item of prev) {
    fs.mkdirSync(path.dirname(item.relPath), { recursive: true });
    fs.writeFileSync(path.join(root, item.relPath), item.content, 'utf8');
  }
  fs.unlinkSync(backupFile);
}

const routeFiles = collectFiles(apiDir);
const backupData = routeFiles.map((fullPath) => ({
  relPath: path.relative(root, fullPath),
  content: fs.readFileSync(fullPath, 'utf8'),
}));

try {
  // Persist crash-safe backup before unlinking route.js files
  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf8');

  for (const fullPath of routeFiles) {
    fs.unlinkSync(fullPath);
  }

  execSync('npx next build', {
    stdio: 'inherit',
    env: { ...process.env, BUILD_APK: '1' },
  });

  console.log('✅ Static bundle generated in out/!');
} finally {
  for (const item of backupData) {
    const full = path.join(root, item.relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, item.content, 'utf8');
  }
  if (fs.existsSync(backupFile)) {
    fs.unlinkSync(backupFile);
  }
  const nextApkDir = path.join(root, '.next-apk');
  if (fs.existsSync(nextApkDir)) {
    try {
      fs.rmSync(nextApkDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch {}
  }
  console.log('🔄 Restored all app/api Serverless Routes for Vercel compatibility.');
}
