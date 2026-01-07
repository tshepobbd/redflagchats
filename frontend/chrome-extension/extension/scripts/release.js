const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { execSync } = require('child_process');
const packageJson = require('../package.json');

const distDir = path.join(__dirname, '..', 'dist');
const releaseDir = path.join(__dirname, '..', 'release');

// Create release directory if it doesn't exist
if (!fs.existsSync(releaseDir)) {
  fs.mkdirSync(releaseDir, { recursive: true });
}

// Get version from package.json
const version = packageJson.version || '1.0.0';
const zipFileName = `redflag-chats-extension-v${version}.zip`;
const zipPath = path.join(releaseDir, zipFileName);

console.log('🚀 Starting release process...');
console.log(`📦 Version: ${version}`);
console.log(`📁 Output: ${zipPath}`);

// Step 1: Build the extension
console.log('\n🔨 Building extension...');
try {
  execSync('npm run build', { 
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
  console.log('✅ Build completed successfully');
} catch (error) {
  console.error('❌ Build failed:', error.message);
  process.exit(1);
}

// Step 2: Verify dist directory exists
if (!fs.existsSync(distDir)) {
  console.error('❌ dist directory does not exist. Build may have failed.');
  process.exit(1);
}

// Step 3: Create zip file
console.log('\n📦 Creating zip file...');
const output = fs.createWriteStream(zipPath);
const archive = archiver('zip', {
  zlib: { level: 9 } // Maximum compression
});

output.on('close', () => {
  const sizeInMB = (archive.pointer() / 1024 / 1024).toFixed(2);
  console.log(`✅ Zip file created successfully!`);
  console.log(`📊 File size: ${sizeInMB} MB`);
  console.log(`📄 Location: ${zipPath}`);
  console.log('\n🎉 Release package ready for Chrome Web Store upload!');
});

output.on('error', (err) => {
  console.error('❌ Error creating zip file:', err);
  process.exit(1);
});

archive.on('error', (err) => {
  console.error('❌ Archive error:', err);
  process.exit(1);
});

archive.on('warning', (err) => {
  if (err.code === 'ENOENT') {
    console.warn('⚠️ Warning:', err);
  } else {
    throw err;
  }
});

archive.pipe(output);

// Add all files from dist directory to zip
archive.directory(distDir, false);

// Finalize the archive
archive.finalize();

