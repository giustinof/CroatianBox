import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const targets = [
  'android/build.gradle',
  'android/app/build.gradle',
  'android/capacitor-cordova-android-plugins/build.gradle',
  'node_modules/@capacitor/android/capacitor/build.gradle',
];

const mirrorBlock = [
  'maven { url "https://maven-central.storage-download.googleapis.com/maven2/" }',
  '        maven { url "https://repo1.maven.org/maven2/" }',
  '        mavenCentral()',
].join('\n');

for (const rel of targets) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, 'utf8');
  if (!txt.includes('maven-central.storage-download.googleapis.com')) {
    const updated = txt.replace(/mavenCentral\(\)/g, mirrorBlock);
    fs.writeFileSync(full, updated, 'utf8');
    console.log(`✅ Patched Google GCS Maven Central Mirror in ${rel}`);
  } else {
    console.log(`✓ Mirror already active in ${rel}`);
  }
}
