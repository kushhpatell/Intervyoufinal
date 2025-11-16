const assert = require('assert');
const { selectQuestionsFromAi } = require('../src/lib/questionSelector');

function run() {
  const fallback = ['f1','f2','f3','f4','f5'];
  const ai = ['a1','a2'];
  const seen = ['a1'];
  const selected = selectQuestionsFromAi(ai, fallback, 5, seen);
  console.log('selected:', selected);
  assert.strictEqual(selected.length, 5, 'Should return requested count');
  // first should prefer unseen 'a2'
  assert.strictEqual(selected[0], 'a2');
  // should include fallback items
  assert(selected.includes('f1'));
  console.log('PASS');
}

run();
