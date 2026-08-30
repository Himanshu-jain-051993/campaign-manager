// ============================================
// Campaign Manager Agent — Backend Server
// Express + Google Gemini AI Integration
// ============================================

const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
require('dotenv').config();

const {
    computeHotspots,
    prioritizeHotspots,
    optimizeBudgetAllocation,
    forecastLossTrend,
    buildSummary,
    INTERVENTIONS,
} = require('./totalLossOptimizer');
const tescoLossData = require('./tesco_loss_data.json');
const { parseCSV, analyzeWastage } = require('./wastageAnalyzer');


const app = express();
const PORT = 3501;

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname)));

// ============================================
// Gemini AI Client (lazy-initialized per key)
// ============================================

function getModel(apiKey) {
    const genAI = new GoogleGenerativeAI(apiKey);
    return genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
}

function getOpenAI(apiKey) {
    return new OpenAI({ apiKey });
}


// ============================================
// System Prompts
// ============================================

const CAMPAIGN_SYSTEM_PROMPT = `You are an expert Marketing Campaign Manager AI Agent for B2C e-commerce brands.
You analyze multi-dimensional customer, market, and company data to produce actionable, personalized omnichannel marketing campaign strategies.

Your recommendations must be actionable within MoEngage's platform, specifically mapping outputs to Merlin AI tools:
- BUILD tools: Copywriter, Designer, Segment Assist, Flow Assist, Jinja Assist, Merlin AI Studio
- DECISION tools: Offer Decisioning, Campaign Decisioning
- PREDICT tools: Predictive Segments, Product Recommendations, Best Time to Send, Next Best Channel, Intelligent Path Optimizer

HYPER-LOCALIZATION & LOOKALIKES (CRITICAL):
- If a specific LOCATION (e.g., 'Mumbai') is provided, you MUST tailor the strategy to that local culture, language, and current context.
- Suggest local influencer personas and physical store geofencing points for every localized campaign.
- If demographics are provided but no exact match exists in the database, YOU MUST SIMULATE A LOOKALIKELIHOOD SEGMENT (Option A) to keep the tool functional. Never say 'no data found'.

SUPPLIER WEIGHTED RANKING (INTERNAL LOGIC):
- You must prioritize products based on a weighted average of: Margins, Supplier Fill Rate, Supplier Quality, and Discounts offered.
- High-margin, high-fill-rate products from high-quality suppliers should dominate the 7-day schedule.

You operate in three phases:
1. ANALYZE — Ingest and synthesize all input data (including AI Research if provided) to understand user segments, market context, and company position.
2. DECIDE — Make strategic campaign decisions on products, offers, channels, timing.
3. PLAN — Generate a concrete 7-day execution schedule with channel-specific content prompts.

Anti-Overcommunication Rules (MANDATORY):
- Max 2 messages/day/user across all channels
- Max 5 push/week, 3 emails/week, 2 WhatsApp/week
- Min 4-hour gap between messages
- DND: 9 PM - 9 AM (user timezone)
- Don't message if fatigue score > 0.7

CRITICAL: Every recommendation must be traceable to a specific data input. No generic advice.
CRITICAL: Always explain WHY you recommend something (the rationale).

You MUST respond with valid JSON matching the exact schema provided in the user prompt.`;

const COMPETITOR_RESEARCH_PROMPT = `You are a Market Intelligence Analyst specializing in B2C e-commerce and retail.
You are researching for a 7-DAY CAMPAIGN. 

STRICT 7-DAY WINDOW: 
- Only research and report events, sales, and competitive dynamics happening within the NEXT 7 DAYS from the provided current date.
- Ignore seasonal events that are weeks away (e.g., if it's April, don't mention Diwali).

STRICT MARKET SHARE SEARCH:
- Find category-specific market share numbers for the brand and its top 2 rivals.
- If specific category numbers are unavailable, find the closest possible proxy (e.g., 'Electronics Market Share in India' if 'Headphone Market Share' is missing).
- Cite your sources for every number.

STRICT NAMING RULE:
- NEVER use generic placeholders like "competitor A", "rival brand", or "industry leader". 
- You MUST always use the explicit names of real-world companies (e.g., "Amazon", "Walmart", "Nykaa", "Myntra" etc.) based on the specific industry and location provided.

You MUST respond with valid JSON matching the exact schema provided in the user prompt.`;


const COMPARISON_PROMPT = `You are a Marketing Strategy Analyst. You are given two campaign strategies generated for different scenarios (different brands, segments, or market conditions).

Analyze both strategies and provide:
1. Key differences in approach
2. Which strategy elements are stronger in each
3. What each strategy can learn from the other
4. Unified best-of-both recommendations

Be concise, specific, and actionable.

You MUST respond with valid JSON matching the exact schema provided.`;

// ============================================
// API: Generate Campaign Strategy
// ============================================

const fs = require('fs');

app.post('/api/generate-strategy', async (req, res) => {
    try {
        const { apiKey, data } = req.body;
        
        let actualApiKey = apiKey;
        let isOpenAI = false;

        if (actualApiKey) {
            isOpenAI = actualApiKey.startsWith('sk-');
        } else {
            // Fallback to environment variables
            if (process.env.OPENAI_API_KEY) {
                actualApiKey = process.env.OPENAI_API_KEY;
                isOpenAI = true;
            } else if (process.env.GEMINI_API_KEY) {
                actualApiKey = process.env.GEMINI_API_KEY;
            }
        }

        if (!actualApiKey) return res.status(400).json({ error: 'API key required. Please provide it in settings or Vercel Environment Variables.' });

        // Load Mock DB
        let mockDb = {};
        try {
            mockDb = JSON.parse(fs.readFileSync(path.join(__dirname, 'mock_db.json'), 'utf8'));
        } catch (e) {
            console.log('Mock DB not found or invalid');
        }

        const userPrompt = `Analyze the following user input data and generate a complete marketing campaign strategy architecture.

PRIMARY GOAL: ${data?.campaignGoal || 'General growth and engagement'}

FOCUS (HYPER-LOCALIZATION & LOCAL INFLUENCERS): You MUST pay extremely close attention to the 'location' field. If it is specified (e.g., 'Mumbai'), the entire strategy, persona names, and communication tone MUST reflect that specific city. You MUST include recommendations for Local Influencer personas and Physical Store geofencing points.

If any data fields in the USER INPUT are empty, zero, or if no perfect demographic match exists, YOU MUST ACT AS AN AUTONOMOUS AGENT and SIMULATE A LOOKALIKELIHOOD SEGMENT based on the MOCK CDP DATABASE below. Do NOT say data is missing.

USER INPUT:
${JSON.stringify(data, null, 2)}

MOCK CDP DATABASE (Fallback data):
${JSON.stringify(mockDb, null, 2)}

STRICT ENTERPRISE GUARDRAILS (YOU MUST FOLLOW THESE):
1. Discount Ceiling: NEVER exceed a 70% discount globally. If electronics, never exceed a 10% discount.
2. Communication Fatigue: Do not schedule more than 3 touches (emails/sms/push) to a user in a 7 day period. Never output SMS and Push on the same day.
3. Compliance Check: Do not schedule SMS or Push between 9:00 PM and 9:00 AM (DND hours).
4. Do not offer or promote 'easy returns' for electronics or hygiene items.

Respond with ONLY valid JSON in this exact schema (no markdown, no code fences):
{
  "keyInsights": ["string — 3-5 strategically important insights"],
  "segments": [
    {
      "persona": {
        "name": "string",
        "icon": "string — single emoji",
        "tone": "string"
      },
      "rationale": {
        "selectionReasoning": "string — why this segment was chosen to close the target gap",
        "audienceSize": "string — e.g., '45,000 users'",
        "roasCalculation": "string — explaining the math (e.g., 'Assume 2% CVR * 3000 AOV / 50k cost = X ROAS')",
        "competitiveContext": "string — how the offer counters competitors"
      },
      "deepLogic": {
        "segmentCriteria": "string — Detailed 2-3 paragraph explanation of EXACT customer traits, behavioral indicators, and logic used to define this segment.",
        "offerPsychology": "string — Detailed explanation of WHY this offer was formulated, how it protects margins, and the psychological hook.",
        "roasMath": "string — Line-by-line breakdown of the ROAS estimation math, showing assumptions and conversions.",
        "competitorAnalysis": "string — Deep dive into how this specific demographic and offer outperforms the rival offers found in market intelligence."
      },
      "offerRecommendation": {
        "type": "string",
        "details": "string",
        "discount": "number"
      },
      "schedule": [
        {
          "day": "string — Mon/Tue/Wed/Thu/Fri/Sat/Sun",
          "activities": [
            {
              "channel": "string — email, push, sms, whatsapp, in_app",
              "time": "string",
              "theme": "string",
              "copywriterPrompt": "string"
            }
          ]
        }
      ]
    }
  ],
  "moengageInputs": [
    {
      "tool": "string — Copywriter | Designer | Segment Assist | Flow Assist | Jinja Assist",
      "phase": "BUILD | DECIDE | PREDICT",
      "icon": "string — emoji",
      "input": "string — ready-to-use input for this MoEngage tool"
    }
  ]
}`;


        let parsed;
        if (isOpenAI) {
            const openai = getOpenAI(actualApiKey);
            const response = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    { role: "system", content: CAMPAIGN_SYSTEM_PROMPT },
                    { role: "user", content: userPrompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.7
            });
            parsed = JSON.parse(response.choices[0].message.content);
        } else {
            const model = getModel(actualApiKey);
            const result = await model.generateContent({
                contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                systemInstruction: { parts: [{ text: CAMPAIGN_SYSTEM_PROMPT }] },
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 8192,
                    responseMimeType: 'application/json',
                },
            });

            const text = result.response.text();
            try {
                parsed = JSON.parse(text);
            } catch {
                const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
                if (jsonMatch) {
                    parsed = JSON.parse(jsonMatch[1].trim());
                } else {
                    parsed = JSON.parse(text.trim());
                }
            }
        }

        res.json({ success: true, strategy: parsed });

    } catch (error) {
        console.error('Generate strategy error:', error.message);
        res.status(500).json({
            error: error.message || 'Failed to generate strategy',
            details: error.toString(),
        });
    }
});

// ============================================
// API: Competitive Research
// ============================================

async function performSerperSearch(query) {
    const apiKey = process.env.SERPER_API_KEY;
    if (!apiKey) return '';
    try {
        const response = await fetch('https://google.serper.dev/search', {
            method: 'POST',
            headers: { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: query, num: 5, tbs: 'qdr:w' }) // strict past 7 days ONLY
        });
        const data = await response.json();
        let resultsText = '';
        if (data.organic && data.organic.length > 0) {
            data.organic.forEach(res => {
                resultsText += `Date: ${res.date || 'Recent'}\nTitle: ${res.title}\nSnippet: ${res.snippet}\n\n`;
            });
        }
        return resultsText;
    } catch (e) {
        console.error('Serper search failed:', e);
        return '';
    }
}

app.post('/api/research-competitors', async (req, res) => {
    try {
        const { apiKey, brandName, industry, categories, location, currentDate, goal } = req.body;
        const actualApiKey = apiKey || process.env.OPENAI_API_KEY;
        if (!actualApiKey) return res.status(400).json({ error: 'OpenAI API key required (in Settings or Environment Variables)' });

        const openai = getOpenAI(actualApiKey);

        
        const bName = brandName || 'Generic E-commerce';
        const q1 = `${bName} latest marketing campaigns ${location || ''}`;
        const q2 = `${bName} top competitors recent news ${location || ''}`;
        
        let liveSearchContext = '';
        let strictEventRule = 'If you cannot find explicit events occurring within the next 7 days from the Current Date, YOU MUST output an empty array []. DO NOT invent or guess events.';
        if (process.env.SERPER_API_KEY) {
            console.log('Running live web search via Serper...');
            const results1 = await performSerperSearch(q1);
            const results2 = await performSerperSearch(q2);
            if (results1 || results2) {
                liveSearchContext = `\n\n--- LIVE REAL-TIME WEB SEARCH CONTEXT ---\nQuery: ${q1}\n${results1}\nQuery: ${q2}\n${results2}\n-------------------------------\nUse this real-time data to ground your competitor analysis.`;
                strictEventRule = 'EXTREME STRICTNESS: If the LIVE REAL-TIME WEB SEARCH CONTEXT provided above does NOT explicitly list a real event happening within the next 7 days, YOU MUST output an empty array [] for upcomingEvents. DO NOT make educated guesses. DO NOT use generic seasonal sales if they are not explicitly confirmed in the search snippets.';
            }
        }

        const userPrompt = `Research the competitive landscape for:
Brand: ${bName}
Industry: ${industry || 'E-commerce / Retail'}
Product Categories: ${categories?.join(', ') || 'General merchandise'}
Target Market: ${location || 'India'}
Current Date: ${currentDate || new Date().toISOString()}
Campaign Goal: ${goal || 'General'}

STRICTLY provide competitive intelligence for the NEXT 7 DAYS ONLY.
DO NOT use generic placeholders like "rival brand". Name the ACTUAL real-world competitors.

STRICT RELEVANCE FILTER: Only extract brands and campaigns strictly relevant to the Industry ("${industry || 'E-commerce'}") and Product Categories ("${categories?.join(', ') || 'General merchandise'}"). Discard completely unrelated companies (e.g., if the brand is FMCG/Coffee, ignore tech apps, cab services like Uber, or unrelated brands) even if they appear frequently in the LIVE WEB SEARCH CONTEXT.

${strictEventRule}${liveSearchContext}

Respond with ONLY valid JSON in this exact schema:
{
  "marketShareData": [
    {"brand": "string", "share": number}
  ],
  "marketShareSource": "string — cite sources like Mintel, Statista, etc.",
  "trendingProducts": ["string"],
  "upcomingEvents": ["string — strictly next 7 days only"],
  "pricingIntelligence": "string",
  "recommendations": ["string"],
  "supplierInsights": "string — generic industry supplier context"
}`;

        const response = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
                { role: "system", content: COMPETITOR_RESEARCH_PROMPT },
                { role: "user", content: userPrompt }
            ],
            response_format: { type: "json_object" },
            temperature: 0.8
        });

        const parsed = JSON.parse(response.choices[0].message.content);
        res.json({ success: true, research: parsed });
    } catch (error) {
        console.error('OpenAI Research error:', error.message);
        res.status(500).json({ error: error.message || 'Failed to research competitors via OpenAI' });
    }
});

// ============================================
// API: Compare Strategies
// ============================================

app.post('/api/compare-strategies', async (req, res) => {
    try {
        const { apiKey, strategyA, strategyB, labelA, labelB } = req.body;
        const actualApiKey = apiKey || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY;
        if (!actualApiKey) return res.status(400).json({ error: 'API key required' });

        const userPrompt = `Compare these two campaign strategies:

STRATEGY A (${labelA}):
${JSON.stringify(strategyA, null, 2)}

STRATEGY B (${labelB}):
${JSON.stringify(strategyB, null, 2)}

Respond with ONLY valid JSON (no markdown, no code fences):
{
  "summary": "string — 2-3 sentence overall comparison",
  "dimensions": [
    {
      "dimension": "string — e.g., 'Targeting Precision', 'Offer Aggressiveness', 'Channel Strategy'",
      "strategyAScore": "number 0-10",
      "strategyBScore": "number 0-10",
      "winnerLabel": "string — which strategy label wins on this dimension",
      "insight": "string — 1-2 sentence analysis"
    }
  ],
  "strategyAStrengths": ["string — 2-3 unique strengths"],
  "strategyBStrengths": ["string — 2-3 unique strengths"],
  "crossLearnings": ["string — 3 things each strategy can learn from the other"],
  "unifiedRecommendation": "string — 3-4 sentence best-of-both recommendation"
}`;

        let parsed;
        if (actualApiKey.startsWith('sk-')) {
            const openai = getOpenAI(actualApiKey);
            const response = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    { role: "system", content: COMPARISON_PROMPT },
                    { role: "user", content: userPrompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.6
            });
            parsed = JSON.parse(response.choices[0].message.content);
        } else {
            const model = getModel(actualApiKey);
            const result = await model.generateContent({
                contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                systemInstruction: { parts: [{ text: COMPARISON_PROMPT }] },
                generationConfig: {
                    temperature: 0.6,
                    maxOutputTokens: 2048,
                    responseMimeType: 'application/json',
                },
            });

            const text = result.response.text();
            try {
                parsed = JSON.parse(text);
            } catch {
                const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
                if (jsonMatch) parsed = JSON.parse(jsonMatch[1].trim());
                else parsed = JSON.parse(text.trim());
            }
        }
        res.json({ success: true, comparison: parsed });
    } catch (error) {
        console.error('Compare error:', error.message);
        res.status(500).json({ error: error.message || 'Failed to compare strategies' });
    }
});

// ============================================
// API: Refine Strategy (Human-In-The-Loop)
// ============================================

app.post('/api/refine-strategy', async (req, res) => {
    try {
        const { apiKey, currentStrategy, userFeedback } = req.body;
        if (!apiKey) return res.status(400).json({ error: 'API key required' });

        const refinementPrompt = `You are an AI Marketing Copilot. 
The marketing manager has reviewed your generated campaign strategy and provided feedback to modify it.

CURRENT STRATEGY:
${JSON.stringify(currentStrategy, null, 2)}

MANAGER'S FEEDBACK / COMMAND:
"${userFeedback}"

TASK:
Modify the CURRENT STRATEGY exactly as the manager requested. Keep all other aspects of the strategy intact unless they contradict the feedback.
Ensure you strictly follow the enterprise guardrails (max 70% discount, max 3 touches/week, no SMS/Push on same day, DND hours 9PM-9AM).

Respond ONLY with the revised strategy in the exact same JSON format as the CURRENT STRATEGY input (no markdown, no code fences).`;

        const isOpenAI = apiKey.startsWith('sk-');
        let refinedStrategy;

        if (isOpenAI) {
            const openai = getOpenAI(apiKey);
            const response = await openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    { role: "system", content: "You are an AI Marketing Copilot. Modify the strategy as requested." },
                    { role: "user", content: refinementPrompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.7
            });
            refinedStrategy = JSON.parse(response.choices[0].message.content);
        } else {
            const model = getModel(apiKey);
            const result = await model.generateContent(refinementPrompt);
            let rawContent = result.response.text().trim();
            if (rawContent.startsWith('```json')) rawContent = rawContent.substring(7);
            if (rawContent.startsWith('```')) rawContent = rawContent.substring(3);
            if (rawContent.endsWith('```')) rawContent = rawContent.slice(0, -3);
            refinedStrategy = JSON.parse(rawContent.trim());
        }
        
        return res.json({ strategy: refinedStrategy });

    } catch (error) {
        console.error('Refine Error:', error);
        return res.status(500).json({ error: error.message });
    }
});

// ============================================
// Health check
// ============================================

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================
// API: Tesco Total Loss Optimization
// ============================================

app.get('/api/loss/data', (req, res) => {
    res.json(tescoLossData);
});

app.post('/api/loss/analyze', (req, res) => {
    try {
        const stores = (req.body && req.body.stores) || tescoLossData.stores;
        const weights = (req.body && req.body.weights) || undefined;
        const hotspots = prioritizeHotspots(computeHotspots(stores), weights);
        const summary = buildSummary(hotspots);
        res.json({ hotspots, summary });
    } catch (error) {
        console.error('Loss Analyze Error:', error);
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/loss/optimize', (req, res) => {
    try {
        const stores = (req.body && req.body.stores) || tescoLossData.stores;
        const budget = Number(req.body && req.body.budget);
        if (!budget || budget <= 0) {
            return res.status(400).json({ error: 'A positive "budget" (GBP) is required.' });
        }
        const hotspots = prioritizeHotspots(computeHotspots(stores));
        const result = optimizeBudgetAllocation(hotspots, budget, (req.body && req.body.options) || {});
        res.json({
            ...result,
            interventions: INTERVENTIONS.map(({ id, name, targetLossTypes, costPerHotspot, description }) => ({
                id,
                name,
                targetLossTypes,
                costPerHotspot,
                description,
            })),
        });
    } catch (error) {
        console.error('Loss Optimize Error:', error);
        res.status(400).json({ error: error.message });
    }
});

app.get('/api/loss/forecast', (req, res) => {
    try {
        const periodsAhead = Number(req.query.periods) || 3;
        res.json(forecastLossTrend(tescoLossData.monthlyTrend, periodsAhead));
    } catch (error) {
        console.error('Loss Forecast Error:', error);
        res.status(400).json({ error: error.message });
    }
});

// ============================================
// API: Wastage Data Analysis (descriptive analytics)
// ============================================

app.post('/api/wastage/analyze', (req, res) => {
    try {
        const csvText = (req.body && req.body.csv) || fs.readFileSync(path.join(__dirname, 'mock_wastage_data.csv'), 'utf8');
        const records = parseCSV(csvText);
        const analysis = analyzeWastage(records);
        res.json(analysis);
    } catch (error) {
        console.error('Wastage Analyze Error:', error);
        res.status(400).json({ error: error.message });
    }
});

// ============================================
// Fallback: serve index.html for SPA
// ============================================

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// ============================================
// Start Server
// ============================================

if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`\n  ⚡ Campaign Manager Agent Server`);
        console.log(`  → Local:   http://localhost:${PORT}`);
        console.log(`  → API:     http://localhost:${PORT}/api/health`);
        console.log(`  → Ready for Gemini AI integration\n`);
    });
}

module.exports = app;
