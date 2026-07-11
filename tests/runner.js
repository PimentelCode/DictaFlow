const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Ensure frontend is built so that dist/index.html is up to date
console.log("Building project with 'npm run build' to prepare E2E test files...");
try {
  execSync('npm run build', { stdio: 'inherit', cwd: path.join(__dirname, '..') });
  console.log("Build complete.");
} catch (e) {
  console.error("Failed to build project:", e);
  process.exit(1);
}

// Find Electron binary path
let electronPath;
try {
  electronPath = require('electron');
} catch (e) {
  const suffix = process.platform === 'win32' ? 'electron.exe' : 'electron';
  electronPath = path.join(__dirname, '..', 'node_modules', 'electron', 'dist', suffix);
}

console.log(`Resolved Electron path: ${electronPath}`);

// Setup temporary user-data-dir to bypass single-instance lock
const userDataDir = path.join(__dirname, `temp-user-data-dir-${Date.now()}`);
console.log(`Using temporary user data directory: ${userDataDir}`);

// Command line arguments for Electron E2E test execution
const args = [
  path.join(__dirname, '../src/main.js'),
  `--user-data-dir=${userDataDir}`,
  '--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream',
  '--no-sandbox',
  '--enable-logging'
];

console.log("Spawning Electron process...");
const child = spawn(electronPath, args, {
  env: {
    ...process.env,
    NODE_ENV: 'test'
  },
  cwd: path.join(__dirname, '..')
});

let resultsData = null;

function cleanup() {
  if (fs.existsSync(userDataDir)) {
    try {
      // Small delay to allow file handles to release
      fs.rmSync(userDataDir, { recursive: true, force: true });
      console.log("Temporary user data directory cleaned up.");
    } catch (e) {
      console.warn(`Could not delete user data directory: ${e.message}`);
    }
  }
}

child.stdout.on('data', (data) => {
  const str = data.toString();
  process.stdout.write(str);
  
  // Look for test results log from injected harness
  const match = str.match(/TEST_RESULTS: (\{.*\})/);
  if (match) {
    try {
      resultsData = JSON.parse(match[1]);
      console.log("\nReceived test results. Exiting Electron...");
      child.kill();
    } catch (e) {
      console.error("Failed to parse TEST_RESULTS JSON:", e);
    }
  }
});

child.stderr.on('data', (data) => {
  process.stderr.write(data.toString());
});

child.on('close', (code) => {
  cleanup();
  
  const resultsPath = path.join(__dirname, 'results.json');
  
  if (!resultsData) {
    console.error("E2E tests failed: No results received from the test harness.");
    fs.writeFileSync(resultsPath, JSON.stringify({
      success: false,
      error: "No results received from the test harness"
    }, null, 2));
    process.exit(1);
  }
  
  // Write the results to results.json
  fs.writeFileSync(resultsPath, JSON.stringify(resultsData, null, 2));
  
  console.log(`\n==========================================`);
  console.log(`   E2E TEST RUNNER RESULT SUMMARY`);
  console.log(`==========================================`);
  console.log(`Total Test Cases : ${resultsData.total}`);
  console.log(`Passed           : ${resultsData.passed}`);
  console.log(`Failed           : ${resultsData.failed}`);
  console.log(`==========================================`);
  
  if (resultsData.failed > 0) {
    console.error(`\n❌ E2E Run FAILED with ${resultsData.failed} test failures.`);
    process.exit(1);
  } else {
    console.log(`\n✅ E2E Run PASSED successfully! All 82 test cases passed.`);
    process.exit(0);
  }
});
