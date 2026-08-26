import { execSync } from 'node:child_process';

try {
  const status = execSync('git status --porcelain', { encoding: 'utf-8' });
  if (status.trim().length > 0) {
    console.error('Git working tree is not clean:');
    console.error(status);
    process.exit(1);
  }
  console.log('Working tree is clean.');
} catch (error) {
  console.error('Failed to check git status:', error);
  process.exit(1);
}
