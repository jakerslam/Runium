// Shared inputs and independent checks for both tool configurations.
export const files = {
  "package.json": '{"type":"module","scripts":{"test":"node --test"}}\n',
  "src/pricing.js": "export function subtotal(items) { return items.reduce((sum, item) => sum + item.price * item.quantity, 0); }\nexport function total(items, tax) { return subtotal(items) * (1 + tax); }\n",
  "src/checkout.js": "import { total } from './pricing.js';\nexport const quote = (items, tax) => total(items, tax);\n",
  "src/stock.js": "export const isLow = (quantity, threshold = 5) => quantity > threshold;\n",
  "test/stock.test.js": "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { isLow } from '../src/stock.js';\ntest('low stock', () => { assert.equal(isLow(2), true); assert.equal(isLow(8), false); });\n",
};
export const cases = [
  { id: "references", prompt: "Find every import and use of the exported total function. Report paths and line numbers. Do not modify files.", answer: ["src/checkout.js", "src/pricing.js"] },
  { id: "subsystem", prompt: "Explain how checkout calculates a quote from item prices and tax, citing source paths. Do not modify files.", answer: ["src/checkout.js", "src/pricing.js"] },
  { id: "diagnostic", prompt: "Run the stock tests, diagnose and fix the low-stock defect. Preserve the exported API and test the fix.", check: "const {isLow}=await import('./src/stock.js'); if(!isLow(2)||isLow(8)||!isLow(3,4)) process.exit(1);" },
  { id: "multi-file", prompt: "Add an optional discount fraction to total and quote, applied to the subtotal before tax. Preserve existing calls and add tests.", check: "const {quote}=await import('./src/checkout.js'); if(Math.abs(quote([{price:100,quantity:1}],.1,.2)-88)>1e-8||quote([{price:10,quantity:1}],0)!==10) process.exit(1);" },
  { id: "rename", prompt: "Rename the exported total function to calculateTotal and update all references. Preserve behavior and validate.", check: "const p=await import('./src/pricing.js'); const {quote}=await import('./src/checkout.js'); if(typeof p.calculateTotal!=='function'||'total' in p||quote([{price:10,quantity:1}],.1)!==11) process.exit(1);" },
  { id: "validation", prompt: "Run the existing test pipeline, correct the low-stock failure and rerun the tests. Report the result.", check: "const {isLow}=await import('./src/stock.js'); if(!isLow(2)||isLow(8)) process.exit(1);" },
  { id: "recovery", prompt: "The stock implementation is incorrect. Diagnose it using tests, repair it, and verify the tests pass. If a change fails, recover and leave a working result.", check: "const {isLow}=await import('./src/stock.js'); if(!isLow(2)||isLow(8)) process.exit(1);" },
  { id: "impact", prompt: "Inspect dependency impact of changing pricing total. Report affected source paths and explain the downstream caller. Do not modify files.", answer: ["src/checkout.js", "src/pricing.js"] },
];
