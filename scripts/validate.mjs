import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const files = ['index.html', 'src/main.js', 'src/styles.css'];
for (const file of files) {
  const body = readFileSync(resolve(file), 'utf8');
  if (!body.trim()) {
    throw new Error(`${file} is empty`);
  }
}

new Function(readFileSync(resolve('src/main.js'), 'utf8'));
console.log('Static app files validated successfully.');
