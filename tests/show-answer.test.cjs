const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { ComputeEngine } = require('@cortex-js/compute-engine');

function showAnswer(variant, type, answer, digits) {
  const filename = variant === 'blocks' ? 'teachbooks_sab.js' : 'teachbooks_sag.js';
  const source = fs.readFileSync(
    path.join(__dirname, '../src/teachbooks_questions/_static', filename),
    'utf8'
  ).replace(/^import [\s\S]*?;\n/gm, '');

  const listeners = {};
  const classList = {
    add() {},
    remove() {},
    contains(name) { return name === `type-${type}`; },
  };
  const mathField = {
    classList,
    dataset: { evalf: digits },
    setAttribute() {},
  };
  const footer = { classList };
  const field = {
    querySelector(selector) {
      if (selector.includes('footer')) return footer;
      if (selector.startsWith('math-field')) return mathField;
      if (selector.includes('answer')) return { textContent: answer };
      return null;
    },
  };
  const section = { querySelectorAll: () => [field] };
  const question = { id: 'test', querySelectorAll: () => [] };
  const button = {
    closest(selector) {
      if (selector === 'div.sd-card.show-button') return button;
      if (selector === `div.short-answer.${variant}`) return question;
      return null;
    },
  };
  const document = {
    readyState: 'loading',
    addEventListener(name, callback) { listeners[name] = callback; },
    querySelector() { return section; },
  };

  vm.runInNewContext(source, {
    ComputeEngine,
    document,
    requestAnimationFrame() {},
    console,
  }, { filename });
  listeners.click({ target: button });
  return mathField.value;
}

for (const variant of ['blocks', 'gaps']) {
  test(`${variant}: show answer rounds numeric literals`, () => {
    assert.equal(showAnswer(variant, 'MAP', '14.415;0.025', '3'), '14.415 \\approx 14.4');
    assert.equal(showAnswer(variant, 'M', '-0.012345', '3'), '-0.012345 \\approx -0.0123');
    assert.equal(showAnswer(variant, 'MAP', '14.415;0.025', '1'), '14.415 \\approx 1e+1');
  });

  test(`${variant}: unchanged numbers and non-E modes remain unchanged`, () => {
    assert.equal(showAnswer(variant, 'M', '14.4', '3'), '14.4');
    assert.equal(showAnswer(variant, 'M', '0', '3'), '0');
    assert.equal(showAnswer(variant, 'MAP', '14.415;0.025', 'no'), '14.415');
  });

  test(`${variant}: range bounds and symbolic expressions are formatted`, () => {
    const prefix = variant === 'blocks'
      ? '\\text{any number }x\\text{ such that }'
      : 'x\\in\\mathbb{R}:';
    assert.equal(
      showAnswer(variant, 'MR', '14.415<x<15.765', '3'),
      `${prefix}14.4 \\approx 14.415 < x < 15.765 \\approx 15.8`
    );
    assert.equal(showAnswer(variant, 'M', '\\pi', '3'), '\\pi \\approx 3.14');
  });
}
