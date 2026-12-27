// Stops a build when a page uses something it never loaded. Such a page builds
// fine and then crashes the moment a customer opens it.
import { ESLint } from 'eslint';

const lint = new ESLint();
const results = await lint.lintFiles(['src/**/*.{js,jsx}']);
const broken = results.flatMap(file => file.messages
  .filter(m => m.fatal || m.ruleId === 'no-undef' || m.ruleId === 'react/jsx-no-undef')
  .map(m => `${file.filePath}:${m.line} ${m.message}`));
if (broken.length) {
  console.error(`These would crash the page:\n${broken.join('\n')}`);
  process.exit(1);
}
console.log('Every name the pages use is loaded.');
