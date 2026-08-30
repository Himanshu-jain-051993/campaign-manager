// ============================================
// Tesco Total Loss Optimization Engine
// Deterministic shrinkage/waste analytics + budget-constrained
// intervention optimizer for retail "total loss" reduction.
//
// Total loss = theft (external/internal) + waste/spoilage + damage
//            + admin/process error + supplier discrepancy,
// expressed against revenue per store x category.
// ============================================

const LOSS_TYPES = [
    'theft_external',
    'theft_internal',
    'waste_spoilage',
    'damage',
    'admin_error',
    'supplier_discrepancy',
];

const LOSS_TYPE_LABELS = {
    theft_external: 'External Theft',
    theft_internal: 'Internal Theft',
    waste_spoilage: 'Waste & Spoilage',
    damage: 'Damage & Breakage',
    admin_error: 'Admin / Process Error',
    supplier_discrepancy: 'Supplier Discrepancy',
};

// Which coverage/risk factor most directly offsets each loss type,
// used to estimate how "recoverable" a hotspot's dominant loss is.
const RECOVERABILITY_FIELD_BY_LOSS_TYPE = {
    theft_external: 'easCoverage',
    theft_internal: 'staffingIndex',
    admin_error: 'cctvCoverage',
    damage: 'staffingIndex',
    supplier_discrepancy: 'cctvCoverage',
    waste_spoilage: null, // handled separately: always fairly recoverable via markdown automation
};

const DEFAULT_WEIGHTS = { value: 0.5, rate: 0.3, recoverability: 0.2 };

// Intervention library: costPerHotspot is an annualized cost (GBP) to deploy
// the lever at a single store x category. maxEffectiveness is the ceiling
// share of the *targeted* loss types it could plausibly eliminate.
const INTERVENTIONS = [
    {
        id: 'eas_tagging',
        name: 'EAS / Source Tagging',
        targetLossTypes: ['theft_external'],
        costPerHotspot: 4500,
        maxEffectiveness: 0.35,
        coverageField: 'easCoverage',
        description: 'Electronic article surveillance tags on high-theft SKUs.',
    },
    {
        id: 'cctv_ai_analytics',
        name: 'AI CCTV & POS Exception Analytics',
        targetLossTypes: ['theft_external', 'theft_internal', 'admin_error'],
        costPerHotspot: 6000,
        maxEffectiveness: 0.25,
        coverageField: 'cctvCoverage',
        description: 'Vision-based theft detection plus scan-avoidance / void analytics at POS.',
    },
    {
        id: 'security_staffing',
        name: 'Dedicated Loss Prevention Officer',
        targetLossTypes: ['theft_external', 'theft_internal'],
        costPerHotspot: 18000,
        maxEffectiveness: 0.4,
        coverageField: 'staffingIndex',
        description: 'Store-based LP presence during peak-risk trading hours.',
    },
    {
        id: 'dynamic_markdown',
        name: 'AI Dynamic Markdown / Reduced-to-Clear',
        targetLossTypes: ['waste_spoilage'],
        costPerHotspot: 3000,
        maxEffectiveness: 0.45,
        coverageField: null,
        shelfLifeSensitive: true,
        description: 'Automated, demand-aware markdown timing ahead of use-by dates.',
    },
    {
        id: 'cycle_counting',
        name: 'Perpetual Inventory / Cycle Counting',
        targetLossTypes: ['admin_error', 'supplier_discrepancy'],
        costPerHotspot: 2500,
        maxEffectiveness: 0.5,
        coverageField: null,
        description: 'High-frequency counts to catch scan/receiving errors early.',
    },
    {
        id: 'staff_training',
        name: 'Colleague Training & Awareness',
        targetLossTypes: ['theft_internal', 'admin_error', 'damage'],
        costPerHotspot: 1500,
        maxEffectiveness: 0.2,
        coverageField: null,
        description: 'Process discipline and awareness programme for handling & tills.',
    },
    {
        id: 'handling_packaging',
        name: 'Improved Handling & Packaging',
        targetLossTypes: ['damage'],
        costPerHotspot: 2000,
        maxEffectiveness: 0.3,
        coverageField: null,
        description: 'Better crating/racking and delivery handling standards.',
    },
    {
        id: 'surplus_redistribution',
        name: 'Surplus Food Redistribution Partnership',
        targetLossTypes: ['waste_spoilage'],
        costPerHotspot: 1200,
        maxEffectiveness: 0.2,
        coverageField: null,
        shelfLifeSensitive: true,
        description: 'Diverts near-expiry stock to charity/staff sale instead of full write-off.',
    },
];

function clamp(x, min, max) {
    return Math.max(min, Math.min(max, x));
}

function round2(x) {
    return Math.round(x * 100) / 100;
}

// Rates/scores (loss rate, effectiveness, ROI, priority score) are small
// fractions where 2-decimal-place rounding would erase real precision
// (e.g. a 2.3% loss rate rounding to 2%), so they get 4 decimal places.
function round4(x) {
    return Math.round(x * 10000) / 10000;
}

function mean(arr) {
    return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function sumTargetLoss(lossByType, targetLossTypes) {
    return targetLossTypes.reduce((s, t) => s + (lossByType[t] || 0), 0);
}

// ------------------------------------------------
// 1. Loss decomposition: flatten store/category data into "hotspots"
// ------------------------------------------------
function computeHotspots(stores) {
    const hotspots = [];
    stores.forEach((store) => {
        (store.categories || []).forEach((cat) => {
            const lossByType = cat.lossByType || {};
            const totalLoss = LOSS_TYPES.reduce((s, t) => s + (lossByType[t] || 0), 0);
            const lossRate = cat.revenue ? totalLoss / cat.revenue : 0;
            const dominantType = LOSS_TYPES.reduce(
                (best, t) => ((lossByType[t] || 0) > (lossByType[best] || 0) ? t : best),
                LOSS_TYPES[0]
            );
            hotspots.push({
                key: `${store.storeId}::${cat.category}`,
                storeId: store.storeId,
                storeName: store.storeName,
                format: store.format,
                region: store.region,
                category: cat.category,
                revenue: cat.revenue,
                shelfLifeDays: cat.shelfLifeDays ?? null,
                lossByType: { ...lossByType },
                totalLoss: round2(totalLoss),
                lossRate: round4(lossRate),
                dominantType,
                riskFactors: cat.riskFactors || {},
            });
        });
    });
    return hotspots;
}

// ------------------------------------------------
// 2. Prioritization: rank hotspots by value at risk, loss rate,
//    and how recoverable the dominant loss type looks today.
// ------------------------------------------------
function estimateRecoverability(hotspot) {
    const field = RECOVERABILITY_FIELD_BY_LOSS_TYPE[hotspot.dominantType];
    if (!field) return 0.6; // waste_spoilage: generally addressable via markdown automation
    const coverage = hotspot.riskFactors[field];
    return clamp(1 - (coverage ?? 0.5), 0, 1);
}

function prioritizeHotspots(hotspots, weights = DEFAULT_WEIGHTS) {
    if (hotspots.length === 0) return [];
    const maxLoss = Math.max(...hotspots.map((h) => h.totalLoss)) || 1;
    const maxRate = Math.max(...hotspots.map((h) => h.lossRate)) || 1;

    const scored = hotspots.map((h) => {
        const normValue = h.totalLoss / maxLoss;
        const normRate = h.lossRate / maxRate;
        const recoverability = estimateRecoverability(h);
        const priorityScore = round4(
            weights.value * normValue + weights.rate * normRate + weights.recoverability * recoverability
        );
        return { ...h, normValue: round4(normValue), normRate: round4(normRate), recoverability: round4(recoverability), priorityScore };
    });

    return scored.sort((a, b) => b.priorityScore - a.priorityScore);
}

// ------------------------------------------------
// 3. Intervention impact estimation
// ------------------------------------------------
function estimateEffectiveness(intervention, hotspot) {
    let eff = intervention.maxEffectiveness;

    if (intervention.coverageField) {
        const coverage = hotspot.riskFactors[intervention.coverageField] ?? 0;
        eff *= 1 - coverage; // diminishing headroom where coverage is already strong
    }

    if (intervention.shelfLifeSensitive) {
        const shelfLifeDays = hotspot.shelfLifeDays ?? 14;
        const shelfLifeFactor = clamp(1 - shelfLifeDays / 21, 0.2, 1); // shorter shelf life -> more benefit
        eff *= shelfLifeFactor;
    }

    return clamp(eff, 0, 0.6); // safety cap: no single lever plausibly kills >60% of a loss type
}

function estimateInterventionImpact(hotspot, intervention) {
    const effectiveness = estimateEffectiveness(intervention, hotspot);
    const targetLoss = sumTargetLoss(hotspot.lossByType, intervention.targetLossTypes);
    return {
        interventionId: intervention.id,
        hotspotKey: hotspot.key,
        effectiveness: round4(effectiveness),
        expectedBenefit: round2(targetLoss * effectiveness),
        cost: intervention.costPerHotspot,
        roi: intervention.costPerHotspot ? round4((targetLoss * effectiveness) / intervention.costPerHotspot) : 0,
    };
}

// ------------------------------------------------
// 4. Budget-constrained optimizer.
//
// This is a multiple-choice knapsack (choose 0..N interventions per
// hotspot under a shared budget) with interacting benefits, since two
// interventions can target the same loss type. That combination is
// NP-hard in general, so we use a greedy heuristic seeded by ROI and
// re-evaluated against *remaining* loss after each pick, which avoids
// double-counting reduction on the same pound of loss and naturally
// yields diminishing returns when stacking levers on one hotspot.
// ------------------------------------------------
function optimizeBudgetAllocation(hotspots, budget, options = {}) {
    const interventions = options.interventions || INTERVENTIONS;
    const maxInterventionsPerHotspot = options.maxInterventionsPerHotspot || 3;
    const minRoiFloor = options.minRoiFloor ?? 0.05; // skip picks worth < 5% of their cost

    const remaining = new Map(hotspots.map((h) => [h.key, { ...h.lossByType }]));
    const appliedCount = new Map(hotspots.map((h) => [h.key, 0]));
    const hotspotByKey = new Map(hotspots.map((h) => [h.key, h]));

    const candidates = [];
    hotspots.forEach((h) => {
        interventions.forEach((iv) => {
            const impact = estimateInterventionImpact(h, iv);
            if (impact.expectedBenefit > 0) {
                candidates.push({ hotspotKey: h.key, interventionId: iv.id, cost: iv.costPerHotspot, seedRoi: impact.roi });
            }
        });
    });
    candidates.sort((a, b) => b.seedRoi - a.seedRoi);

    let spent = 0;
    const selections = [];

    for (const c of candidates) {
        if ((appliedCount.get(c.hotspotKey) || 0) >= maxInterventionsPerHotspot) continue;
        if (spent + c.cost > budget) continue;

        const iv = interventions.find((x) => x.id === c.interventionId);
        const hotspot = hotspotByKey.get(c.hotspotKey);
        const remLoss = remaining.get(c.hotspotKey);
        const effectiveness = estimateEffectiveness(iv, hotspot);
        const targetLossNow = sumTargetLoss(remLoss, iv.targetLossTypes);
        const actualBenefit = targetLossNow * effectiveness;

        if (actualBenefit < c.cost * minRoiFloor) continue;

        iv.targetLossTypes.forEach((t) => {
            if (remLoss[t]) remLoss[t] -= remLoss[t] * effectiveness;
        });

        spent += c.cost;
        appliedCount.set(c.hotspotKey, (appliedCount.get(c.hotspotKey) || 0) + 1);
        selections.push({
            hotspotKey: c.hotspotKey,
            storeId: hotspot.storeId,
            storeName: hotspot.storeName,
            category: hotspot.category,
            interventionId: iv.id,
            interventionName: iv.name,
            cost: iv.costPerHotspot,
            effectivenessApplied: round4(effectiveness),
            expectedBenefit: round2(actualBenefit),
            roi: round4(actualBenefit / iv.costPerHotspot),
        });
    }

    const totalBenefit = round2(selections.reduce((s, c) => s + c.expectedBenefit, 0));

    return {
        selections,
        totalCost: round2(spent),
        totalBenefit,
        budgetRemaining: round2(budget - spent),
        overallRoi: spent ? round4(totalBenefit / spent) : 0,
    };
}

// ------------------------------------------------
// 5. Trend forecasting via ordinary least-squares linear regression
//    over a monthly total-loss series.
// ------------------------------------------------
function forecastLossTrend(monthlySeries, periodsAhead = 3) {
    const n = monthlySeries.length;
    if (n < 2) throw new Error('forecastLossTrend requires at least 2 historical periods.');

    const xs = monthlySeries.map((_, i) => i);
    const ys = monthlySeries.map((m) => m.totalLoss);
    const xMean = mean(xs);
    const yMean = mean(ys);
    const num = xs.reduce((s, x, i) => s + (x - xMean) * (ys[i] - yMean), 0);
    const den = xs.reduce((s, x) => s + (x - xMean) ** 2, 0);
    const slope = den ? num / den : 0;
    const intercept = yMean - slope * xMean;

    const forecast = [];
    for (let i = 0; i < periodsAhead; i++) {
        const x = n + i;
        forecast.push({ periodIndex: x, projectedLoss: round2(intercept + slope * x) });
    }

    return {
        slope: round2(slope),
        intercept: round2(intercept),
        trendDirection: slope > 0.5 ? 'worsening' : slope < -0.5 ? 'improving' : 'stable',
        forecast,
    };
}

// ------------------------------------------------
// 6. Company-wide summary rollup
// ------------------------------------------------
function buildSummary(prioritizedHotspots) {
    const totalRevenue = round2(prioritizedHotspots.reduce((s, h) => s + h.revenue, 0));
    const totalLoss = round2(prioritizedHotspots.reduce((s, h) => s + h.totalLoss, 0));
    const lossByType = {};
    LOSS_TYPES.forEach((t) => {
        lossByType[t] = round2(prioritizedHotspots.reduce((s, h) => s + (h.lossByType[t] || 0), 0));
    });

    return {
        totalRevenue,
        totalLoss,
        lossRate: totalRevenue ? round4(totalLoss / totalRevenue) : 0,
        lossByType,
        topLossType: LOSS_TYPES.reduce((best, t) => (lossByType[t] > lossByType[best] ? t : best), LOSS_TYPES[0]),
        topHotspots: prioritizedHotspots.slice(0, 5),
    };
}

module.exports = {
    LOSS_TYPES,
    LOSS_TYPE_LABELS,
    INTERVENTIONS,
    DEFAULT_WEIGHTS,
    computeHotspots,
    prioritizeHotspots,
    estimateInterventionImpact,
    optimizeBudgetAllocation,
    forecastLossTrend,
    buildSummary,
};
