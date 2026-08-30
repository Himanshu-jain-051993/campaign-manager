// ============================================
// Sanity checks for totalLossOptimizer.js
// Run with: node test_loss_optimizer.js
// ============================================

const assert = require('assert');
const {
    LOSS_TYPES,
    computeHotspots,
    prioritizeHotspots,
    optimizeBudgetAllocation,
    forecastLossTrend,
    buildSummary,
} = require('./totalLossOptimizer');
const { stores, monthlyTrend } = require('./tesco_loss_data.json');

let passed = 0;
function check(name, fn) {
    fn();
    passed++;
    console.log(`  ok - ${name}`);
}

console.log('Total Loss Optimizer — sanity checks\n');

const hotspots = computeHotspots(stores);

check('computeHotspots produces one row per store x category', () => {
    const expected = stores.reduce((s, st) => s + st.categories.length, 0);
    assert.strictEqual(hotspots.length, expected);
});

check('every hotspot totalLoss equals sum of its loss types', () => {
    hotspots.forEach((h) => {
        const sum = LOSS_TYPES.reduce((s, t) => s + (h.lossByType[t] || 0), 0);
        assert.ok(Math.abs(sum - h.totalLoss) < 0.01, `${h.key}: ${sum} != ${h.totalLoss}`);
    });
});

const prioritized = prioritizeHotspots(hotspots);

check('prioritizeHotspots is sorted descending by priorityScore', () => {
    for (let i = 1; i < prioritized.length; i++) {
        assert.ok(prioritized[i - 1].priorityScore >= prioritized[i].priorityScore);
    }
});

check('priorityScore stays within [0, 1]', () => {
    prioritized.forEach((h) => {
        assert.ok(h.priorityScore >= 0 && h.priorityScore <= 1.001, `${h.key}: ${h.priorityScore}`);
    });
});

const summary = buildSummary(prioritized);

check('summary totalLoss equals sum of per-type totals', () => {
    const sum = LOSS_TYPES.reduce((s, t) => s + summary.lossByType[t], 0);
    assert.ok(Math.abs(sum - summary.totalLoss) < 0.5);
});

check('summary lossRate matches totalLoss / totalRevenue', () => {
    const expected = summary.totalRevenue ? summary.totalLoss / summary.totalRevenue : 0;
    assert.ok(Math.abs(expected - summary.lossRate) < 0.001);
});

check('optimizer never exceeds the given budget', () => {
    const budget = 25000;
    const result = optimizeBudgetAllocation(prioritized, budget);
    assert.ok(result.totalCost <= budget, `spent ${result.totalCost} > budget ${budget}`);
    assert.ok(result.totalBenefit >= 0);
    const recomputedCost = result.selections.reduce((s, c) => s + c.cost, 0);
    assert.ok(Math.abs(recomputedCost - result.totalCost) < 0.01);
});

check('optimizer respects maxInterventionsPerHotspot', () => {
    const result = optimizeBudgetAllocation(prioritized, 500000, { maxInterventionsPerHotspot: 1 });
    const counts = {};
    result.selections.forEach((s) => {
        counts[s.hotspotKey] = (counts[s.hotspotKey] || 0) + 1;
    });
    Object.values(counts).forEach((c) => assert.ok(c <= 1));
});

check('optimizer with zero budget selects nothing', () => {
    const result = optimizeBudgetAllocation(prioritized, 1);
    assert.strictEqual(result.selections.length, 0);
    assert.strictEqual(result.totalCost, 0);
});

check('bigger budget never yields less total benefit', () => {
    const small = optimizeBudgetAllocation(prioritized, 20000);
    const large = optimizeBudgetAllocation(prioritized, 200000);
    assert.ok(large.totalBenefit >= small.totalBenefit);
});

check('forecastLossTrend returns the requested number of periods', () => {
    const result = forecastLossTrend(monthlyTrend, 3);
    assert.strictEqual(result.forecast.length, 3);
    assert.ok(['worsening', 'stable', 'improving'].includes(result.trendDirection));
});

console.log(`\n${passed} checks passed.`);
