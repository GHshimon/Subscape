import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const elements = new Map();

function element(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      innerHTML: '',
      dataset: {},
      addEventListener() {},
      querySelectorAll() { return []; },
      scrollIntoView() {},
      append() {},
      click() {},
      remove() {},
    });
  }
  return elements.get(id);
}

globalThis.localStorage = {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; },
  setItem(key, value) { this.data.set(key, value); },
};

Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText() {} } },
  configurable: true,
});

globalThis.confirm = () => true;
globalThis.Blob = class Blob {
  constructor(parts, options) {
    this.parts = parts;
    this.options = options;
  }
};
globalThis.URL = {
  createObjectURL: () => 'blob:subscape-smoke-test',
  revokeObjectURL() {},
};
globalThis.document = {
  body: element('body'),
  createElement: () => element(`created-${Math.random().toString(16).slice(2)}`),
  getElementById: element,
  querySelectorAll: () => [],
};

new Function(readFileSync(resolve('src/main.js'), 'utf8'))();

const html = element('root').innerHTML;
const requiredLabels = [
  '開発環境サービス台帳',
  'サービス一覧',
  'JSONバックアップ',
  'サンプルに戻す',
  '新しいサービスを登録',
];

const missingLabels = requiredLabels.filter((label) => !html.includes(label));
if (missingLabels.length) {
  throw new Error(`Smoke test failed. Missing labels: ${missingLabels.join(', ')}`);
}

console.log('Subscape smoke test passed. Initial UI rendered successfully.');
