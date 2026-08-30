// ============================================
// Tesco Wastage Data Analyzer
// Parses SKU-level wastage CSV records and produces descriptive
// analytics: breakdowns, trends, and data-driven observations.
// (Descriptive only — no cost/intervention prescriptions here;
// see totalLossOptimizer.js for budget-constrained recommendations.)
// ============================================

const REQUIRED_COLUMNS = [
    'waste_date', 'store_id', 'store_name', 'category', 'sku', 'product_name',
    'reason_code', 'quantity_wasted', 'unit_cost_gbp', 'value_wasted_gbp',
];

const NUMERIC_COLUMNS = new Set([
    'quantity_wasted', 'unit_cost_gbp', 'value_wasted_gbp',
    'shelf_life_days', 'order_qty', 'delivery_qty', 'on_hand_qty',
]);

function round2(x) {
    return Math.round(x * 100) / 100;
}

// Rates/ratios (pctOfValue, correlation, over-delivery %) need finer
// precision than currency — 2-decimal-place rounding would erase real
// signal (e.g. a 2.3% share rounding to 2%).
function round4(x) {
    return Math.round(x * 10000) / 10000;
}

// Minimal RFC4180-style CSV parser: handles quoted fields, embedded
// commas/newlines, and "" escaped quotes. No external dependency.
function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    const pushField = () => { row.push(field); field = ''; };
    const pushRow = () => { pushField(); rows.push(row); row = []; };

    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
            if (c === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else {
                field += c;
            }
        } else if (c === '"') {
            inQuotes = true;
        } else if (c === ',') {
            pushField();
        } else if (c === '\n') {
            pushRow();
        } else if (c === '\r') {
            // skip; \n handles the row break
        } else {
            field += c;
        }
    }
    if (field.length > 0 || row.length > 0) pushRow();

    const nonEmptyRows = rows.filter((r) => !(r.length === 1 && r[0] === ''));
    if (nonEmptyRows.length === 0) return [];

    const header = nonEmptyRows[0].map((h) => h.trim());
    return nonEmptyRows.slice(1).map((r) => {
        const obj = {};
        header.forEach((col, idx) => {
            const raw = r[idx] !== undefined ? r[idx] : '';
            obj[col] = NUMERIC_COLUMNS.has(col) && raw !== '' ? Number(raw) : raw;
        });
        return obj;
    });
}

function validateRecords(records) {
    if (records.length === 0) throw new Error('No wastage records found in the supplied data.');
    const columns = Object.keys(records[0]);
    const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
    if (missing.length > 0) {
        throw new Error(`Wastage data is missing required column(s): ${missing.join(', ')}`);
    }
}

function groupSum(records, keyFn) {
    const map = new Map();
    records.forEach((r) => {
        const key = keyFn(r);
        const value = Number(r.value_wasted_gbp) || 0;
        const units = Number(r.quantity_wasted) || 0;
        if (!map.has(key)) map.set(key, { key, value: 0, units: 0, recordCount: 0 });
        const entry = map.get(key);
        entry.value += value;
        entry.units += units;
        entry.recordCount += 1;
    });
    return [...map.values()]
        .map((e) => ({ ...e, value: round2(e.value) }))
        .sort((a, b) => b.value - a.value);
}

function withShare(groups, totalValue) {
    return groups.map((g) => ({ ...g, pctOfValue: totalValue ? round4(g.value / totalValue) : 0 }));
}

function monthKey(dateStr) {
    return String(dateStr).slice(0, 7); // YYYY-MM
}

function pearsonCorrelation(xs, ys) {
    const n = xs.length;
    if (n < 2) return 0;
    const xMean = xs.reduce((s, v) => s + v, 0) / n;
    const yMean = ys.reduce((s, v) => s + v, 0) / n;
    let num = 0, denX = 0, denY = 0;
    for (let i = 0; i < n; i++) {
        const dx = xs[i] - xMean;
        const dy = ys[i] - yMean;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
    }
    const den = Math.sqrt(denX * denY);
    return den ? round4(num / den) : 0;
}

function shelfLifeBucket(days) {
    if (days == null || Number.isNaN(days)) return 'unknown';
    if (days <= 3) return 'short (<=3 days)';
    if (days <= 14) return 'medium (4-14 days)';
    return 'long (>14 days)';
}

function analyzeWastage(records) {
    validateRecords(records);

    const totalValue = round2(records.reduce((s, r) => s + (Number(r.value_wasted_gbp) || 0), 0));
    const totalUnits = records.reduce((s, r) => s + (Number(r.quantity_wasted) || 0), 0);
    const dates = records.map((r) => r.waste_date).filter(Boolean).sort();

    const byReason = withShare(groupSum(records, (r) => r.reason_code || 'unspecified'), totalValue);
    const byCategory = withShare(groupSum(records, (r) => r.category || 'unspecified'), totalValue);
    const byStore = withShare(groupSum(records, (r) => r.store_name || r.store_id || 'unspecified'), totalValue);

    const topSkus = groupSum(records, (r) => `${r.sku || ''}::${r.product_name || ''}`)
        .slice(0, 15)
        .map((g) => {
            const [sku, productName] = g.key.split('::');
            const skuRecords = records.filter((r) => r.sku === sku);
            const reasonCounts = groupSum(skuRecords, (r) => r.reason_code || 'unspecified');
            return {
                sku, productName, value: g.value, units: g.units, recordCount: g.recordCount,
                dominantReason: reasonCounts[0] ? reasonCounts[0].key : null,
                category: skuRecords[0] ? skuRecords[0].category : null,
            };
        });

    const monthlyMap = groupSum(records, (r) => monthKey(r.waste_date)).sort((a, b) => (a.key < b.key ? -1 : 1));

    const shelfLifeBreakdown = withShare(
        groupSum(records, (r) => shelfLifeBucket(Number(r.shelf_life_days))),
        totalValue
    );

    // Over-delivery vs waste correlation, where order/delivery data is present.
    let overDeliveryInsight = null;
    const withOrderData = records.filter(
        (r) => Number.isFinite(Number(r.order_qty)) && Number.isFinite(Number(r.delivery_qty)) && r.order_qty !== ''
    );
    if (withOrderData.length >= 5) {
        const overDeliveryPct = withOrderData.map((r) =>
            Number(r.order_qty) ? (Number(r.delivery_qty) - Number(r.order_qty)) / Number(r.order_qty) : 0
        );
        const wasteValues = withOrderData.map((r) => Number(r.value_wasted_gbp) || 0);
        const correlation = pearsonCorrelation(overDeliveryPct, wasteValues);
        const avgOverDeliveryPct = round4(overDeliveryPct.reduce((s, v) => s + v, 0) / overDeliveryPct.length);
        overDeliveryInsight = { correlation, avgOverDeliveryPct, sampleSize: withOrderData.length };
    }

    const observations = buildObservations({ totalValue, byReason, byCategory, shelfLifeBreakdown, overDeliveryInsight, topSkus });

    return {
        summary: {
            recordCount: records.length,
            totalUnitsWasted: totalUnits,
            totalValueWasted: totalValue,
            avgValuePerRecord: records.length ? round2(totalValue / records.length) : 0,
            dateRange: { from: dates[0] || null, to: dates[dates.length - 1] || null },
        },
        byReason,
        byCategory,
        byStore,
        topSkus,
        monthlyTrend: monthlyMap.map((m) => ({ month: m.key, value: m.value, units: m.units })),
        shelfLifeBreakdown,
        overDeliveryInsight,
        observations,
    };
}

function buildObservations({ totalValue, byReason, byCategory, shelfLifeBreakdown, overDeliveryInsight, topSkus }) {
    const obs = [];

    if (byReason[0]) {
        obs.push(`"${byReason[0].key}" is the single largest driver of wastage value, accounting for ${(byReason[0].pctOfValue * 100).toFixed(1)}% (£${byReason[0].value.toLocaleString('en-GB')}) of total loss.`);
    }
    if (byCategory[0]) {
        obs.push(`${byCategory[0].key} is the highest-wastage category at £${byCategory[0].value.toLocaleString('en-GB')} (${(byCategory[0].pctOfValue * 100).toFixed(1)}% of total).`);
    }
    const shortShelf = shelfLifeBreakdown.find((s) => s.key.startsWith('short'));
    if (shortShelf && shortShelf.pctOfValue > 0.3) {
        obs.push(`Short shelf-life items (<=3 days) contribute a disproportionate ${(shortShelf.pctOfValue * 100).toFixed(1)}% of wastage value despite being a small slice of the catalog — a strong candidate for tighter ordering cadence.`);
    }
    if (overDeliveryInsight && overDeliveryInsight.correlation > 0.2) {
        obs.push(`Wastage value correlates with over-delivery vs. order quantity (r=${overDeliveryInsight.correlation}), with an average over-delivery of ${(overDeliveryInsight.avgOverDeliveryPct * 100).toFixed(1)}% — suggesting forecast/ordering accuracy is a meaningful lever.`);
    }
    if (topSkus[0]) {
        obs.push(`${topSkus[0].productName} is the single biggest SKU contributor to wastage value (£${topSkus[0].value.toLocaleString('en-GB')}), most often due to "${topSkus[0].dominantReason}".`);
    }
    if (totalValue > 0 && byReason.length > 0) {
        const top3Share = round2(byReason.slice(0, 3).reduce((s, r) => s + r.pctOfValue, 0));
        obs.push(`The top 3 waste reasons together explain ${(top3Share * 100).toFixed(1)}% of total wastage value — root-causing just these would address most of the loss.`);
    }
    return obs;
}

module.exports = {
    parseCSV,
    analyzeWastage,
    validateRecords,
    REQUIRED_COLUMNS,
};
