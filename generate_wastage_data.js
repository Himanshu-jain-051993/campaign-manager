// ============================================
// Generates a realistic mock SKU-level Tesco wastage dataset
// (no real Tesco data — synthetic, for demo/analysis purposes).
// Run with: node generate_wastage_data.js
// Output: mock_wastage_data.csv
// ============================================

const fs = require('fs');
const path = require('path');

// Deterministic PRNG (mulberry32) so the dataset is reproducible.
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const rand = mulberry32(20260830);
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const randFloat = (min, max, dp = 2) => Number((rand() * (max - min) + min).toFixed(dp));
const pick = (arr) => arr[randInt(0, arr.length - 1)];

function weightedPick(weights) {
    const total = Object.values(weights).reduce((s, w) => s + w, 0);
    let r = rand() * total;
    for (const [key, w] of Object.entries(weights)) {
        if (r < w) return key;
        r -= w;
    }
    return Object.keys(weights)[0];
}

const STORES = [
    { storeId: 'T-EXT-041', storeName: 'Tesco Extra — Watford', region: 'South East' },
    { storeId: 'T-SUP-118', storeName: 'Tesco Superstore — Manchester Piccadilly', region: 'North West' },
    { storeId: 'T-MET-207', storeName: 'Tesco Metro — Glasgow Central', region: 'Scotland' },
    { storeId: 'T-EXP-355', storeName: 'Tesco Express — Cardiff Bay', region: 'Wales' },
    { storeId: 'T-EXT-088', storeName: 'Tesco Extra — Leeds White Rose', region: 'Yorkshire & Humber' },
];

// category -> { shelfLifeDays, unitCost:[min,max], eventProbability, skus, reasonWeights }
const CATEGORIES = {
    'Fresh Produce': {
        shelfLifeDays: 5,
        unitCost: [0.3, 2.5],
        eventProbability: 0.32,
        skus: ['British Strawberries 400g', 'Baby Spinach 200g', 'Ripe & Ready Avocados 4pk', 'Vine Tomatoes 500g'],
        reasonWeights: { expired: 45, forecast_error: 20, damaged: 15, overstock_markdown: 10, supplier_reject: 7, other: 3 },
    },
    'Meat, Fish & Poultry': {
        shelfLifeDays: 4,
        unitCost: [2, 12],
        eventProbability: 0.26,
        skus: ['Finest Scottish Salmon Fillets', 'British Chicken Breast Fillets 650g', 'British Beef Mince 500g', 'Smoked Bacon Rashers 300g'],
        reasonWeights: { expired: 50, forecast_error: 15, damaged: 10, supplier_reject: 15, overstock_markdown: 5, other: 5 },
    },
    Bakery: {
        shelfLifeDays: 2,
        unitCost: [0.5, 3],
        eventProbability: 0.34,
        skus: ['Tiger Bloomer Loaf', 'All Butter Croissants 6pk', 'Seeded Batch Loaf', 'Belgian Chocolate Muffins 4pk'],
        reasonWeights: { expired: 55, overstock_markdown: 20, forecast_error: 15, damaged: 5, other: 5 },
    },
    'Dairy & Chilled': {
        shelfLifeDays: 9,
        unitCost: [0.5, 4],
        eventProbability: 0.25,
        skus: ['Semi Skimmed Milk 4pt', 'Mature Cheddar 400g', 'Natural Yogurt 1kg', 'Free Range Eggs 12pk'],
        reasonWeights: { expired: 40, forecast_error: 20, overstock_markdown: 15, damaged: 10, supplier_reject: 10, other: 5 },
    },
    Frozen: {
        shelfLifeDays: 200,
        unitCost: [1, 6],
        eventProbability: 0.14,
        skus: ['Garden Peas 1kg', 'Margherita Pizza', 'Chicken Nuggets 500g', 'Vanilla Ice Cream 900ml'],
        reasonWeights: { damaged: 30, expired: 20, overstock_markdown: 25, forecast_error: 15, other: 10 },
    },
    'Deli & Ready Meals': {
        shelfLifeDays: 4,
        unitCost: [1.5, 5],
        eventProbability: 0.24,
        skus: ['Chicken Tikka Masala Ready Meal', 'Honey Roast Ham 200g', 'Fresh Pasta Carbonara', 'Houmous 200g'],
        reasonWeights: { expired: 50, forecast_error: 20, overstock_markdown: 15, damaged: 10, other: 5 },
    },
    'Flowers & Plants': {
        shelfLifeDays: 6,
        unitCost: [3, 15],
        eventProbability: 0.15,
        skus: ['Fairtrade Rose Bouquet', 'Mixed Seasonal Bouquet', 'Potted Orchid', 'Sunflower Bunch'],
        reasonWeights: { expired: 60, damaged: 20, overstock_markdown: 15, other: 5 },
    },
    'Health & Beauty': {
        shelfLifeDays: 400,
        unitCost: [2, 15],
        eventProbability: 0.08,
        skus: ['Shampoo & Conditioner Set', 'Vitamin C Tablets 60s', 'Electric Toothbrush Heads 4pk', 'Moisturising Body Lotion 400ml'],
        reasonWeights: { damaged: 35, customer_return: 25, overstock_markdown: 20, expired: 10, other: 10 },
    },
    'Beers, Wines & Spirits': {
        shelfLifeDays: 365,
        unitCost: [4, 25],
        eventProbability: 0.07,
        skus: ['Chilean Malbec 75cl', 'Craft Lager 4pk', 'Prosecco 75cl', 'Single Malt Whisky 70cl'],
        reasonWeights: { damaged: 50, customer_return: 20, overstock_markdown: 20, other: 10 },
    },
};

const START_DATE = new Date('2026-03-01');
const END_DATE = new Date('2026-08-29');

function toISODate(d) {
    return d.toISOString().slice(0, 10);
}

function csvEscape(value) {
    const s = String(value);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const rows = [];
const header = [
    'waste_date', 'store_id', 'store_name', 'region', 'category', 'sku', 'product_name',
    'reason_code', 'quantity_wasted', 'unit_cost_gbp', 'value_wasted_gbp',
    'shelf_life_days', 'order_qty', 'delivery_qty', 'on_hand_qty',
];
rows.push(header.join(','));

let skuCounter = 1000;
const skuIdByName = new Map();
function skuIdFor(name) {
    if (!skuIdByName.has(name)) skuIdByName.set(name, `SKU-${skuCounter++}`);
    return skuIdByName.get(name);
}

for (let d = new Date(START_DATE); d <= END_DATE; d.setDate(d.getDate() + 1)) {
    const dateStr = toISODate(d);
    STORES.forEach((store) => {
        Object.entries(CATEGORIES).forEach(([category, cfg]) => {
            if (rand() > cfg.eventProbability) return; // no waste event logged for this store/category/day

            const eventCount = randInt(1, 2);
            for (let i = 0; i < eventCount; i++) {
                const productName = pick(cfg.skus);
                const sku = skuIdFor(productName);
                const reason = weightedPick(cfg.reasonWeights);
                const quantity = randInt(1, 40);
                const unitCost = randFloat(cfg.unitCost[0], cfg.unitCost[1]);
                const valueWasted = Number((quantity * unitCost).toFixed(2));

                const orderQty = randInt(50, 300);
                // forecast_error / overstock_markdown events get a noticeably larger
                // over-delivery vs order, so the analyzer can surface that correlation.
                const overDeliveryBias = reason === 'forecast_error' || reason === 'overstock_markdown' ? randInt(15, 60) : randInt(-10, 15);
                const deliveryQty = Math.max(0, orderQty + overDeliveryBias);
                const onHandQty = Math.max(0, deliveryQty - randInt(0, deliveryQty));

                rows.push([
                    dateStr, store.storeId, store.storeName, store.region, category, sku, productName,
                    reason, quantity, unitCost, valueWasted,
                    cfg.shelfLifeDays, orderQty, deliveryQty, onHandQty,
                ].map(csvEscape).join(','));
            }
        });
    });
}

const outPath = path.join(__dirname, 'mock_wastage_data.csv');
fs.writeFileSync(outPath, rows.join('\n') + '\n');
console.log(`Wrote ${rows.length - 1} wastage records to ${outPath}`);
