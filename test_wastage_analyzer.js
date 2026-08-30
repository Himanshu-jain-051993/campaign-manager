// ============================================
// Sanity checks for wastageAnalyzer.js
// Run with: node test_wastage_analyzer.js
// ============================================

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { parseCSV, analyzeWastage, validateRecords } = require('./wastageAnalyzer');

let passed = 0;
function check(name, fn) {
    fn();
    passed++;
    console.log(`  ok - ${name}`);
}

console.log('Wastage Analyzer — sanity checks\n');

const csvText = fs.readFileSync(path.join(__dirname, 'mock_wastage_data.csv'), 'utf8');
const records = parseCSV(csvText);

check('parseCSV recovers the expected column set', () => {
    const expectedCols = ['waste_date', 'store_id', 'store_name', 'region', 'category', 'sku', 'product_name', 'reason_code', 'quantity_wasted', 'unit_cost_gbp', 'value_wasted_gbp', 'shelf_life_days', 'order_qty', 'delivery_qty', 'on_hand_qty'];
    assert.deepStrictEqual(Object.keys(records[0]), expectedCols);
});

check('parseCSV coerces numeric columns to numbers', () => {
    assert.strictEqual(typeof records[0].quantity_wasted, 'number');
    assert.strictEqual(typeof records[0].value_wasted_gbp, 'number');
    assert.ok(!Number.isNaN(records[0].value_wasted_gbp));
});

check('parseCSV handles quoted fields containing commas', () => {
    const quoted = parseCSV('a,b,c\n"x,y",2,3\n');
    assert.strictEqual(quoted[0].a, 'x,y');
});

check('validateRecords rejects data missing required columns', () => {
    assert.throws(() => validateRecords([{ foo: 1 }]), /missing required column/);
});

check('validateRecords rejects empty input', () => {
    assert.throws(() => validateRecords([]), /No wastage records/);
});

const analysis = analyzeWastage(records);

check('summary totalValueWasted matches sum of value_wasted_gbp', () => {
    const expected = records.reduce((s, r) => s + r.value_wasted_gbp, 0);
    assert.ok(Math.abs(expected - analysis.summary.totalValueWasted) < 1);
});

check('summary recordCount matches input length', () => {
    assert.strictEqual(analysis.summary.recordCount, records.length);
});

check('byReason values sum to total (within rounding)', () => {
    const sum = analysis.byReason.reduce((s, r) => s + r.value, 0);
    assert.ok(Math.abs(sum - analysis.summary.totalValueWasted) < 1);
});

check('byReason is sorted descending by value', () => {
    for (let i = 1; i < analysis.byReason.length; i++) {
        assert.ok(analysis.byReason[i - 1].value >= analysis.byReason[i].value);
    }
});

check('byCategory pctOfValue values are within [0,1] and sum to ~1', () => {
    analysis.byCategory.forEach((c) => assert.ok(c.pctOfValue >= 0 && c.pctOfValue <= 1));
    const sum = analysis.byCategory.reduce((s, c) => s + c.pctOfValue, 0);
    assert.ok(Math.abs(sum - 1) < 0.01);
});

check('topSkus is capped and sorted by value', () => {
    assert.ok(analysis.topSkus.length <= 15);
    for (let i = 1; i < analysis.topSkus.length; i++) {
        assert.ok(analysis.topSkus[i - 1].value >= analysis.topSkus[i].value);
    }
});

check('monthlyTrend is chronologically ordered', () => {
    for (let i = 1; i < analysis.monthlyTrend.length; i++) {
        assert.ok(analysis.monthlyTrend[i - 1].month <= analysis.monthlyTrend[i].month);
    }
});

check('observations is a non-empty array of strings', () => {
    assert.ok(Array.isArray(analysis.observations));
    assert.ok(analysis.observations.length > 0);
    analysis.observations.forEach((o) => assert.strictEqual(typeof o, 'string'));
});

check('overDeliveryInsight correlation is within [-1,1]', () => {
    if (analysis.overDeliveryInsight) {
        assert.ok(analysis.overDeliveryInsight.correlation >= -1 && analysis.overDeliveryInsight.correlation <= 1);
    }
});

console.log(`\n${passed} checks passed.`);
