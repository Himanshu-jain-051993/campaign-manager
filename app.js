// ============================================
// Campaign Manager Agent — Core Logic v2
// With Gemini AI Backend + Comparison Mode
// ============================================

let currentStep = 0;
let savedStrategies = [];
try {
    savedStrategies = JSON.parse(localStorage.getItem('cma_strategies') || '[]');
} catch(e) {
    console.error('Failed to parse saved strategies from localStorage', e);
    savedStrategies = [];
}
let currentStrategy = null;
let currentStrategySource = 'local';

const API_BASE = window.location.origin;

let latestResearch = null;

// ============================================
// Init
// ============================================
function initApp() {
    console.log('initApp executing. document.readyState:', document.readyState);
    try {
        initNavigation();
        console.log('initNavigation complete');
        initTagInputs();
        console.log('initTagInputs complete');
        initReset();
        initExport();
        initSettings();
        initResearch();
        initComparison();
        initRefinement();
        loadSettings();
        updateSavedCount();
        console.log('initApp completed successfully.');
    } catch(err) {
        console.error('CRITICAL ERROR inside initApp:', err);
    }
}

console.log('Evaluating app.js script. document.readyState:', document.readyState);
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// ============================================
// Settings
// ============================================
function getApiKey() { return localStorage.getItem('cma_apikey') || ''; }
function getOpenAIKey() { return localStorage.getItem('cma_openai_apikey') || ''; }
function getAIMode() { return localStorage.getItem('cma_mode') || 'local'; }


function loadSettings() {
    const key = getApiKey();
    const openAIKey = getOpenAIKey();
    const mode = getAIMode();
    document.getElementById('apiKeyInput').value = key;
    document.getElementById('openaiKeyInput').value = openAIKey;
    if (mode === 'gemini') document.getElementById('modeGemini').checked = true;
    else if (mode === 'openai') document.getElementById('modeOpenAI').checked = true;
    else document.getElementById('modeLocal').checked = true;
    updateAIBadge();
    updateApiStatus();
}



function initSettings() {
    document.getElementById('btnSettings').addEventListener('click', () => {
        document.getElementById('settingsOverlay').classList.add('visible');
    });
    document.getElementById('settingsClose').addEventListener('click', () => {
        document.getElementById('settingsOverlay').classList.remove('visible');
    });
    document.getElementById('settingsOverlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) e.currentTarget.classList.remove('visible');
    });
    document.getElementById('settingsSave').addEventListener('click', () => {
        localStorage.setItem('cma_apikey', document.getElementById('apiKeyInput').value.trim());
        localStorage.setItem('cma_openai_apikey', document.getElementById('openaiKeyInput').value.trim());
        localStorage.setItem('cma_mode', document.querySelector('input[name="aiMode"]:checked').value);
        updateAIBadge();
        updateApiStatus();
        document.getElementById('settingsOverlay').classList.remove('visible');
    });
    document.getElementById('toggleKeyVisibility').addEventListener('click', () => {
        const inp = document.getElementById('apiKeyInput');
        inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    document.getElementById('toggleOpenAIKeyVisibility').addEventListener('click', () => {
        const inp = document.getElementById('openaiKeyInput');
        inp.type = inp.type === 'password' ? 'text' : 'password';
    });
}


function updateAIBadge() {
    const badge = document.getElementById('aiBadge');
    const mode = getAIMode();
    const geminiKey = getApiKey();
    const openaiKey = getOpenAIKey();
    
    if (mode === 'gemini' && geminiKey) {
        badge.textContent = 'GEMINI AI';
        badge.classList.add('ai-active');
    } else if (mode === 'openai' && openaiKey) {
        badge.textContent = 'OPENAI';
        badge.classList.add('ai-active');
    } else if (mode === 'local') {
        badge.textContent = 'LOCAL';
        badge.classList.remove('ai-active');
    } else {
        badge.textContent = 'OFFLINE';
        badge.classList.remove('ai-active');
    }
    
    const genText = document.getElementById('generateBtnText');
    if (genText) {
        if (mode === 'gemini' && geminiKey) genText.textContent = 'Generate with Gemini';
        else if (mode === 'openai' && openaiKey) genText.textContent = 'Generate with OpenAI';
        else genText.textContent = 'Generate Campaign Strategy';
    }
}


function updateApiStatus() {
    const dot = document.querySelector('#apiStatus .status-dot');
    const text = document.querySelector('#apiStatus .status-text');
    const key = getApiKey();
    const openAIKey = getOpenAIKey();
    const mode = getAIMode();
    
    let statusMsg = '';
    let isOnline = false;

    if (key) { statusMsg += 'Gemini API Key saved. '; }
    if (openAIKey) { statusMsg += 'OpenAI API Key saved. '; }
    
    if (mode === 'gemini' && !key) statusMsg = '⚠️ Select Gemini key for Gemini mode';
    if (mode === 'openai' && !openAIKey) statusMsg = '⚠️ Select OpenAI key for OpenAI mode';
    if (mode === 'local') statusMsg = 'Using local rule engine (no AI)';

    if ((mode === 'gemini' && key) || (mode === 'openai' && openAIKey)) {
        isOnline = true;
        statusMsg = `Ready to generate with ${mode === 'gemini' ? 'Gemini' : 'OpenAI'}`;
    }

    dot.className = isOnline ? 'status-dot online' : 'status-dot offline';
    text.textContent = statusMsg;
}



// ============================================
// Navigation
// ============================================
function initNavigation() {
    console.log('initNavigation started');
    document.querySelectorAll('.nav-step').forEach(btn => {
        btn.addEventListener('click', () => {
            const t = parseInt(btn.getAttribute('data-step'));
            console.log('nav-step click triggered for step:', t);
            if (t <= currentStep + 1) goToStep(t);
        });
    });
    
    // Explicit button handlers
    const b1 = document.getElementById('btnToStep1');
    if (b1) {
        console.log('Attaching click to btnToStep1');
        b1.onclick = () => { console.log('btnToStep1 clicked'); goToStep(1); };
    } else { console.error('btnToStep1 NOT FOUND in DOM!'); }
    const b2 = document.getElementById('btnToStep2'); if (b2) b2.onclick = () => goToStep(2);
    const bB0 = document.getElementById('btnBackTo0'); if (bB0) bB0.onclick = () => goToStep(0);
    const bB1 = document.getElementById('btnBackTo1'); if (bB1) bB1.onclick = () => goToStep(1);
    const bB2 = document.getElementById('btnBackTo2'); if (bB2) bB2.onclick = () => goToStep(2);
    
    const bG = document.getElementById('btnGenerate'); if (bG) bG.onclick = generateCampaign;
    const bR = document.getElementById('btnRetry'); if (bR) bR.onclick = () => goToStep(2);
    console.log('initNavigation complete');
}

function goToStep(step) {
    console.log('goToStep called with step:', step);
    document.querySelectorAll('.nav-step').forEach((s, i) => {
        s.classList.remove('active','completed');
        if (i < step) s.classList.add('completed');
        if (i === step) s.classList.add('active');
    });
    document.querySelectorAll('.step-connector').forEach((c, i) => {
        c.classList.toggle('filled', i < step);
    });
    document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));
    const panel = document.querySelector(`[data-panel="${step}"]`);
    if (panel) { 
        panel.classList.add('active'); 
        try { window.scrollTo({top:0,behavior:'smooth'}); } catch(e) { console.error('ScrollTo failed', e); }
    } else {
        console.error('goToStep: Found no panel for step', step);
    }
    currentStep = step;
}

// ============================================
// Tag Input System
// ============================================
const tagData = {
    segmentTagsContainer:[], purchaseCatsContainer:[], searchQueriesContainer:[],
    eventsContainer:[], trendingContainer:[], overstockContainer:[],
    oosContainer:[], winningKeywordsContainer:[], newProductsContainer:[]
};

function initTagInputs() {
    [['segmentTagInput','segmentTagsContainer'],['purchaseCatInput','purchaseCatsContainer'],
     ['searchQueryInput','searchQueriesContainer'],['eventsInput','eventsContainer'],
     ['trendingInput','trendingContainer'],['overstockInput','overstockContainer'],
     ['oosInput','oosContainer'],['winningKeywordsInput','winningKeywordsContainer'],
     ['newProductsInput','newProductsContainer']
    ].forEach(([inputId, containerId]) => {
        const input = document.getElementById(inputId);
        if (!input) return;
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter' && input.value.trim()) {
                e.preventDefault(); addTag(containerId, input.value.trim()); input.value = '';
            }
        });
        const wrapper = input.closest('.tag-input-wrapper');
        if (wrapper) wrapper.addEventListener('click', () => input.focus());
    });
}

function addTag(cid, text) {
    if (!tagData[cid]) tagData[cid] = [];
    if (tagData[cid].includes(text)) return;
    tagData[cid].push(text); renderTags(cid);
}
function removeTag(cid, text) {
    tagData[cid] = tagData[cid].filter(t => t !== text); renderTags(cid);
}
function renderTags(cid) {
    const c = document.getElementById(cid);
    if (!c) return;
    c.innerHTML = tagData[cid].map(t => `<span class="tag-item">${esc(t)}<span class="tag-remove" onclick="removeTag('${cid}','${esc(t)}')">&times;</span></span>`).join('');
}
function esc(t) { const d=document.createElement('div'); d.textContent=t; return d.innerHTML; }

// ============================================
// Sliders & Gap

function initReset() {
    document.getElementById('btnReset').addEventListener('click', () => {
        if (!confirm('Reset all inputs?')) return;
        document.querySelectorAll('.field-input,.field-textarea').forEach(e => e.value='');
        document.querySelectorAll('.field-select').forEach(e => e.selectedIndex=0);
        Object.keys(tagData).forEach(k => { tagData[k]=[]; renderTags(k); });
        const gapContainer = document.getElementById('targetGapContainer');
        if (gapContainer) gapContainer.style.display='none';
    });
}

// ============================================
// Data Collection
// ============================================
function collectAllData() {
    const v = id => document.getElementById(id)?.value?.trim()||'';
    const n = id => parseFloat(document.getElementById(id)?.value)||0;
    return {
        campaignGoal: v('campaignGoal'),
        customer: {

            location:v('custLocation'), ageBracket:v('custAge'), gender:v('custGender'),
            segmentTags:tagData.segmentTagsContainer, lifecycle:v('custLifecycle'), language:v('custLanguage'),
            aov:n('custAOV'), topCategories:tagData.purchaseCatsContainer,
            lastPurchaseCat:v('custPurchaseCat'), lastPurchaseMonths:n('custLastPurchase'),
            minNps:n('custMinNPS'), maxNps:n('custMaxNPS'),
            lastAppOpen:v('custLastOpen'),
            visitTime:v('custVisitTime'), searchQueries:tagData.searchQueriesContainer,
            channels:[...document.querySelectorAll('#optedChannels input:checked')].map(c=>c.value)
        },
        market: {
            compCampaigns:v('compCampaigns'), compFeatures:v('compFeatures'),
            marketTrends:v('marketTrends'), govRegulations:v('govRegulations')
        },
        company: {
            targetCategories:tagData.newProductsContainer, activeOffers:v('activeOffers'),
            overstock:tagData.overstockContainer, outOfStock:tagData.oosContainer,
            quarterlyTarget:n('quarterlyTarget'), yearlyTarget:n('yearlyTarget'),
            maxDiscount:n('maxDiscount'), totalBudget:n('totalBudget'),
            targetROAS:n('targetROAS'), targetCAC:n('targetCAC'), brandName:v('brandName')
        }
    };
}

// ============================================
// AI Research (Competitor Auto-Fill)
// ============================================
function initResearch() {
    document.getElementById('btnResearch').addEventListener('click', runResearch);
    document.getElementById('researchBannerClose').addEventListener('click', () => {
        document.getElementById('researchBanner').style.display = 'none';
    });
}

async function runResearch() {
    const apiKey = getApiKey();
    const btn = document.getElementById('btnResearch');
    const spinner = document.getElementById('researchSpinner');
    const btnText = document.getElementById('researchBtnText');
    btn.disabled = true; spinner.style.display='block'; btnText.textContent='Researching...';

    try {
        const brand = document.getElementById('brandName').value.trim() || 'E-commerce brand';
        const cats = tagData.purchaseCatsContainer;
        const location = document.getElementById('custLocation').value.trim();
        const goal = document.getElementById('campaignGoal')?.value.trim();
        const currentDate = new Date().toISOString();

        const openaiKey = getOpenAIKey();

        const resp = await fetch(`${API_BASE}/api/research-competitors`, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ apiKey: openaiKey, brandName:brand, categories:cats, location, currentDate, goal })
        });


        const result = await resp.json();
        if (!resp.ok) throw new Error(result.error || 'Research failed');

        const r = result.research;
        latestResearch = r; // Store for strategy generation


        // Append AI Data to manual inputs
        const trendsEl = document.getElementById('marketTrends');
        if (r.trendingProducts && r.trendingProducts.length > 0) {
            const newTrends = r.trendingProducts.join(', ');
            trendsEl.value = trendsEl.value ? trendsEl.value + '\n[AI Context]: ' + newTrends : newTrends;
        }
        
        const compFeaturesEl = document.getElementById('compFeatures');
        if (r.upcomingEvents && r.upcomingEvents.length > 0) {
            const newEvents = r.upcomingEvents.join(', ');
            compFeaturesEl.value = compFeaturesEl.value ? compFeaturesEl.value + '\n[AI Context]: ' + newEvents : newEvents;
        }
        
        if (r.pricingIntelligence) {
             const compCampEl = document.getElementById('compCampaigns');
             compCampEl.value = compCampEl.value ? compCampEl.value + '\n[AI Context]: ' + r.pricingIntelligence : r.pricingIntelligence;
        }
        if (r.supplierInsights) {
             const govEl = document.getElementById('govRegulations');
             govEl.value = govEl.value ? govEl.value + '\n[AI Context]: ' + r.supplierInsights : r.supplierInsights;
        }

            const card = document.getElementById('researchInsightsCard');
            card.style.display = 'block';
            let insightsHtml = r.recommendations.map(rec =>
                `<div class="research-insight-item">${esc(rec)}</div>`
            ).join('');
            
            if (r.upcomingEvents && r.upcomingEvents.length > 0) {
                 insightsHtml += `<div class="research-insight-item" style="margin-top:8px;"><strong>📅 Next 7 Days:</strong> ${esc(r.upcomingEvents.join(', '))}</div>`;
            }

            document.getElementById('researchInsightsBody').innerHTML = insightsHtml;

        // Render Market Share Chart
        const chartContainer = document.getElementById('marketShareChartContainer');
        const barsContainer = document.getElementById('marketShareBars');
        const sourceDiv = document.getElementById('marketShareSource');
        
        if (r.marketShareData && r.marketShareData.length > 0) {
            chartContainer.style.display = 'block';
            sourceDiv.textContent = `Source: ${r.marketShareSource || 'Estimated'}`;
            
            barsContainer.innerHTML = r.marketShareData.map(item => {
                const isBrand = item.brand.toLowerCase() === brand.toLowerCase();
                const color = isBrand ? 'var(--accent-indigo)' : 'var(--border-strong)';
                return `
                <div style="display:flex; align-items:center; margin-bottom:8px;">
                    <div style="width:80px; font-size:12px; font-weight:500; color:var(--text-secondary); text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${esc(item.brand)}</div>
                    <div style="flex-grow:1; height:16px; background:var(--bg-card); border-radius:4px; overflow:hidden; margin:0 12px; border:1px solid var(--border-subtle);">
                        <div style="width:${Math.min(item.share, 100)}%; height:100%; background:${color};"></div>
                    </div>
                    <div style="width:30px; font-size:12px; font-weight:bold; color:var(--text-primary); text-align:right;">${item.share}%</div>
                </div>`;
            }).join('');
        } else {
            chartContainer.style.display = 'none';
        }

        // Show banner
        document.getElementById('researchBanner').style.display = 'flex';

        document.getElementById('researchBannerText').textContent = `Competitive data for ${brand} auto-filled by OpenAI.`;

    } catch (err) {
        alert('Research failed: ' + err.message);
    } finally {
        btn.disabled = false; spinner.style.display='none'; btnText.textContent='AI Auto-Research';
    }
}

// ============================================
// Refinement (Human-in-the-Loop)
// ============================================
function initRefinement() {
    const btn = document.getElementById('btnRefineSubmit');
    const input = document.getElementById('refineInput');
    if (!btn || !input) return;

    btn.addEventListener('click', runRefinement);
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter') runRefinement();
    });
}

async function runRefinement() {
    const input = document.getElementById('refineInput');
    const feedback = input.value.trim();
    if (!feedback || !currentStrategy || currentStrategySource !== 'ai') return;

    const btn = document.getElementById('btnRefineSubmit');
    const spinner = document.getElementById('refineSpinner');
    const btnText = document.getElementById('refineBtnText');
    
    btn.disabled = true; spinner.style.display = 'block'; btnText.textContent = 'Refining...';

    try {
        const selectedKey = getApiKey() || getOpenAIKey();
        const resp = await fetch(`${API_BASE}/api/refine-strategy`, {
            method:'POST', headers:{'Content-Type':'application/json'},
            body: JSON.stringify({ apiKey: selectedKey, currentStrategy, userFeedback: feedback })
        });
        const result = await resp.json();
        if (!resp.ok) throw new Error(result.error);
        
        currentStrategy = result.strategy;
        // Re-render
        renderAIResults(currentStrategy, collectAllData());
        input.value = '';
    } catch (err) {
        alert('Refinement failed: ' + err.message);
    } finally {
        btn.disabled = false; spinner.style.display = 'none'; btnText.textContent = 'Update';
    }
}

// ============================================
// Campaign Generation
// ============================================
async function generateCampaign() {
    const data = collectAllData();
    const geminiKey = getApiKey();
    const openaiKey = getOpenAIKey();
    const mode = getAIMode();
    
    const useAI = (mode === 'gemini') || (mode === 'openai');
    const selectedKey = mode === 'openai' ? openaiKey : geminiKey;
    const modelName = mode === 'openai' ? 'OpenAI' : 'Gemini AI';

    // Inject latest research if available
    if (latestResearch) {
        data.aiResearch = latestResearch;
    }




    // Navigate to step 3
    goToStep(3);

    const genState = document.getElementById('generatingState');
    const errState = document.getElementById('errorState');
    const results = document.getElementById('resultsContainer');
    const footer = document.getElementById('resultFooter');
    genState.style.display='flex'; errState.style.display='none'; results.style.display='none'; footer.style.display='none';
    document.getElementById('genTitle').textContent = useAI ? `Generating Strategy with ${modelName}` : 'Generating Strategy';


    const statusText = document.getElementById('genStatusText');
    const progressBar = document.getElementById('genProgressBar');

    if (useAI) {
        // AI Mode — call backend
        const stages = [
            {pct:20,text:`Sending data to ${modelName}...`},
            {pct:40,text:`Analyzing customer + market signals...`},
            {pct:60,text:'Building campaign strategy...'}
        ];

        let stageIdx = 0;
        const interval = setInterval(() => {
            if (stageIdx < stages.length) {
                progressBar.style.width = stages[stageIdx].pct+'%';
                statusText.textContent = stages[stageIdx].text;
                stageIdx++;
            }
        }, 1500);

        try {
            const resp = await fetch(`${API_BASE}/api/generate-strategy`, {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({ apiKey: selectedKey, data })
            });

            clearInterval(interval);
            const result = await resp.json();
            if (!resp.ok) throw new Error(result.error || 'Generation failed');

            progressBar.style.width = '100%';
            statusText.textContent = 'Strategy ready!';
            await sleep(400);

            currentStrategy = result.strategy;
            currentStrategySource = 'ai';
            renderAIResults(result.strategy, data);
            genState.style.display='none'; results.style.display='flex'; footer.style.display='flex';
            document.getElementById('refineSection').style.display='flex';
        } catch(err) {
            clearInterval(interval);
            genState.style.display='none'; errState.style.display='flex';
            document.getElementById('errorTitle').textContent = 'Generation Failed';
            document.getElementById('errorMessage').textContent = err.message + '\n\nTip: Check your API key in Settings, or switch to Local mode.';
        }
    } else {
        // Local mode — use built-in engine
        const stages = [
            {pct:15,text:'Querying Mock CDP Database...'},{pct:30,text:'Processing customer intelligence...'},
            {pct:50,text:'Optimizing offer mechanics...'},{pct:70,text:'Building channel mix...'},
            {pct:90,text:'Generating 7-day schedule...'},{pct:100,text:'Strategy ready!'}
        ];
        
        let mockDb = { customerSegments: [], companyCatalogs: [] };
        try {
            const mResp = await fetch('mock_db.json');
            mockDb = await mResp.json();
        } catch(e) { console.error('Failed to load mock DB'); }

        for (const s of stages) { await sleep(400+Math.random()*300); progressBar.style.width=s.pct+'%'; statusText.textContent=s.text; }
        await sleep(300);
        const strategy = buildLocalStrategy(data, mockDb);
        currentStrategy = strategy;
        currentStrategySource = 'local';
        renderLocalResults(strategy, data);
        genState.style.display='none'; results.style.display='flex'; footer.style.display='flex';
        document.getElementById('refineSection').style.display='none';
    }
    // Reset save button
    const saveBtn = document.getElementById('btnSaveStrategy');
    saveBtn.classList.remove('saved');
    saveBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg> Save for Comparison';
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ============================================
// Render AI Results
// ============================================
function renderAIResults(s, data) {
    const brand = data.company.brandName || 'Brand';

    // Source badge
    const modelName = s.modelSource || (data.apiKey?.startsWith('sk-') ? 'OpenAI' : 'Gemini AI');
    document.getElementById('aiSourceBadge').innerHTML = `<span class="badge-dot ai"></span> Generated by <strong>${modelName}</strong> · ${new Date().toLocaleTimeString()}`;

    document.getElementById('strategySubtitle').textContent = `Campaign Architecture for ${brand}`;

    // Insights
    if (s.keyInsights?.length) {
        const ir = document.getElementById('insightsRow');
        ir.style.display = 'block';
        ir.innerHTML = `<div class="insights-title">💡 Executive Summary & Insights</div><ul class="insights-list">${s.keyInsights.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`;
    }

    // Segment Portfolio
    const segments = s.segments || [];
    let portfolioHtml = `<div class="strategy-header"><div class="strategy-icon" style="background:var(--accent-indigo-soft);color:var(--accent-indigo)">👥</div><div class="strategy-title">Segment Portfolio</div></div>`;
    
    if (segments.length > 0) {
        portfolioHtml += `<div class="segment-portfolio" style="display:grid; gap:16px; margin-top:12px;">`;
        segments.forEach((seg, i) => {
            const p = seg.persona || {};
            const r = seg.rationale || {};
            const o = seg.offerRecommendation || {};
            const isActive = i === 0;
            
            portfolioHtml += `
            <div class="card segment-card ${isActive ? 'active-segment' : ''}" data-index="${i}" onclick="switchSegmentSchedule(${i})" style="border: 1px solid ${isActive ? 'var(--accent-indigo)' : 'var(--border-subtle)'}; cursor: pointer; transition: all 0.2s;">
                <div class="card-header"><div class="card-title">${p.icon||'⚡'} ${esc(p.name||'Segment')} — ${esc(o.type||'Offer')}</div></div>
                <div class="card-body" style="font-size:13px; color:var(--text-secondary);">
                    <p style="margin-bottom:8px" class="logic-link" onclick="event.stopPropagation(); showDeepLogic(${i}, 'segmentCriteria')"><strong>Rationale:</strong> ${esc(r.selectionReasoning||'')}</p>
                    <p style="margin-bottom:8px" class="logic-link" onclick="event.stopPropagation(); showDeepLogic(${i}, 'roasMath')"><strong>ROAS / Math:</strong> ${esc(r.roasCalculation||'')} (Size: ${esc(r.audienceSize||'N/A')})</p>
                    <p style="margin-bottom:8px" class="logic-link" onclick="event.stopPropagation(); showDeepLogic(${i}, 'competitorAnalysis')"><strong>Competitor Context:</strong> ${esc(r.competitiveContext||'')}</p>
                    <p class="logic-link" onclick="event.stopPropagation(); showDeepLogic(${i}, 'offerPsychology')"><strong>Offer:</strong> ${esc(o.details||'')} (${o.discount||0}% off)</p>
                </div>
            </div>`;
        });
        portfolioHtml += `</div>`;
    }
    
    document.getElementById('segmentStrategy').innerHTML = portfolioHtml;

    // We no longer have product, offer, mixed elements globally.
    // Let's clear the old summary/product/channel grids off the UI or leave them blank.
    const sumRow = document.getElementById('summaryRow');
    if (sumRow) sumRow.innerHTML = '';
    
    document.getElementById('productStrategy').innerHTML = '';
    document.getElementById('offerStrategy').innerHTML = '';
    document.getElementById('channelMixStrategy').innerHTML = '';

    // Schedule (Render the first segment's schedule)
    if (segments.length > 0 && segments[0].schedule) {
        renderScheduleFromAI(segments[0].schedule, segments[0].persona?.name);
    } else {
        document.getElementById('scheduleSection').innerHTML = '';
    }

    // MoEngage
    if (s.moengageInputs) {
        renderMoEngageFromAI(s.moengageInputs);
    }
}

// ============================================
// XAI Deep Logic Modal
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('xaiClose')?.addEventListener('click', () => {
        document.getElementById('xaiOverlay').classList.remove('visible');
    });
    document.getElementById('xaiOverlay')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) e.currentTarget.classList.remove('visible');
    });
});

window.showDeepLogic = function(segmentIndex, type) {
    if (!currentStrategy || !currentStrategy.segments || !currentStrategy.segments[segmentIndex]) return;
    const seg = currentStrategy.segments[segmentIndex];
    const logic = seg.deepLogic || {};
    
    let title = "Decision Deep Dive";
    let content = logic[type] || "Detailed rationale is not available for this segment in this strategy run.";
    
    if (type === 'segmentCriteria') title = `🧠 Segment Criteria: ${seg.persona?.name||''}`;
    if (type === 'offerPsychology') title = `💎 Offer Psychology: ${seg.offerRecommendation?.type||''}`;
    if (type === 'roasMath') title = `📈 ROAS Math Breakdown`;
    if (type === 'competitorAnalysis') title = `⚔️ Competitor Context`;

    document.getElementById('xaiModalTitle').innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
        ${esc(title)}
    `;
    // Replace newlines with breaks for good formatting
    document.getElementById('xaiBody').innerHTML = `<div style="padding:10px 0;">${esc(content).replace(/\n/g, '<br/>')}</div>`;
    
    document.getElementById('xaiOverlay').classList.add('visible');
};

// Helper to switch segment schedule without reloading
window.switchSegmentSchedule = function(index) {
    if (!currentStrategy || !currentStrategy.segments || !currentStrategy.segments[index]) return;
    
    // Update border highlights
    const cards = document.querySelectorAll('.segment-card');
    cards.forEach((c, i) => {
        if (i === index) {
            c.style.border = '1px solid var(--accent-indigo)';
            c.classList.add('active-segment');
        } else {
            c.style.border = '1px solid var(--border-subtle)';
            c.classList.remove('active-segment');
        }
    });

    // Re-render schedule
    const seg = currentStrategy.segments[index];
    renderScheduleFromAI(seg.schedule, seg.persona?.name);
};

function renderScheduleFromAI(schedule, segmentName) {
    const days = schedule.map(day => {
        const acts = (day.activities||[]).map(a => `
            <div class="activity">
                <span class="activity-channel channel-${(a.channel||'').toLowerCase()}">${(a.channel||'').toUpperCase()}</span>
                <div class="activity-content">
                    <div class="activity-theme">${esc(a.theme||'')}</div>
                    <div class="activity-time">⏰ ${a.time||'Best Time'}</div>
                    <div class="activity-prompt">${esc(a.copywriterPrompt||'')}</div>
                </div>
            </div>`).join('');
        return `<div class="schedule-day"><div class="day-label"><span class="day-name">${day.day||''}</span></div><div class="day-activities">${acts}</div></div>`;
    }).join('');
    document.getElementById('scheduleSection').innerHTML = `
        <div class="schedule-header"><div class="strategy-icon" style="background:var(--accent-violet-soft);color:var(--accent-violet)">📅</div><div class="schedule-title">Execution Schedule (Primary: ${esc(segmentName||'Target')})</div></div>
        <div class="schedule-grid">${days}</div>`;
}

function renderMoEngageFromAI(inputs) {
    const cards = inputs.map(t => `
        <div class="tool-card">
            <div class="tool-card-header"><span class="tool-card-icon">${t.icon||'🔧'}</span><span class="tool-card-name">${t.tool||''}</span><span class="tool-card-phase phase-${(t.phase||'build').toLowerCase()}">${t.phase||'BUILD'}</span></div>
            <div class="tool-card-input">${esc(t.input||'')}</div>
        </div>`).join('');
    document.getElementById('moengageSection').innerHTML = `
        <div class="moengage-header"><div class="strategy-icon" style="background:linear-gradient(135deg,var(--accent-indigo-soft),var(--accent-violet-soft));color:var(--accent-indigo)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div><div class="moengage-title">MoEngage Merlin AI Inputs</div><span class="moengage-badge">READY TO USE</span></div>
        <div class="tool-cards">${cards}</div>`;
}

// ============================================
// Local Strategy Engine (fallback)
// ============================================
function buildLocalStrategy(data, mockDb) {
    let c = data.customer, m = data.market, co = data.company;
    
    // Simulate CDP fetch if fields are extremely sparse
    const isSparse = !c.lifecycle && !co.quarterlyTarget && c.topCategories.length === 0;
    
    if (isSparse && mockDb.customerSegments.length > 0) {
        // Pick random from mock DB
        const rCust = mockDb.customerSegments[Math.floor(Math.random() * mockDb.customerSegments.length)];
        const rCo = mockDb.companyCatalogs[Math.floor(Math.random() * mockDb.companyCatalogs.length)];
        c = { ...rCust, channels: ['push', 'email', 'in_app'] };
        co = { ...rCo, overstock: rCo.overstock, winningKeywords: ['Flash Sale', 'Exclusive'] };
        m = { ...m, trending: rCust.topCategories };
    }

    const brand = co.brandName || 'Brand';
    const persona = getPersona(c);
    const offer = getOffer(c, co, 'moderate');
    
    const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const themes = ['Discovery','Social Proof',offer.type+' Launch','Personalized Picks','Urgency','Flash Sale Peak','Thank You'];
    const schedule = days.map((d,i) => ({
        day: d,
        activities: [{
            channel: ['email', 'push', 'in_app'][i % 3],
            time: '10:00 AM',
            theme: themes[i],
            copywriterPrompt: `Write a message for ${persona.name}. Theme: ${themes[i]}. Tone: ${persona.tone}. Mention ${offer.discount}% off.`
        }]
    }));

    const persona2 = {name:'Deal Hunters', icon:'🎯', tone:'Urgent/FOMO'};
    const offer2 = getOffer(c, co, 'high');
    const schedule2 = days.map((d,i) => ({
        day: d,
        activities: [{
            channel: ['sms', 'email', 'push'][i % 3],
            time: '08:00 PM',
            theme: themes[i],
            copywriterPrompt: `Write a short, urgency-driven message for ${persona2.name}. Theme: ${themes[i]}. Tone: ${persona2.tone}. Mention ${offer2.discount}% off ending soon.`
        }]
    }));

    return {
        keyInsights: [
            "Local Rule Engine executed a standardized pattern.",
            "Converted singular input into a multi-segment portfolio."
        ],
        segments: [
            {
                persona,
                rationale: {
                    selectionReasoning: "Primary target based on input signals or CDP match.",
                    audienceSize: "50,000 estimated users",
                    roasCalculation: "Local logic assumes 3x ROAS baseline",
                    competitiveContext: "Offer counters standard market discounting"
                },
                deepLogic: {
                    segmentCriteria: "This segment was selected because they exhibit active engagement within the last 30 days but have a high cart abandonment rate. They are price-sensitive but highly receptive to personalized nudges over Push notifications and Email.",
                    offerPsychology: "We opted for a 'Smart Bundle' rather than a flat, raw discount. This protects margins by requiring a higher AOV to access the perk, pushing their basket size up by 30% while remaining under the enterprise maximum discount guardrail.",
                    roasMath: "Expected Reach: 50,000 users.\nEstimated CVR: 3.5%\nProjected Buyers: 1,750\nAverage Basket Size: ₹1,500\nTotal Gross Revenue: ₹2,625,000\nCampaign Cost (Tooling/Discounts): ₹875,000\nCalculated ROAS: 3.0x",
                    competitorAnalysis: "Competitor 'BrandX' is currently running a flat 20% off. Our bundle psychology masks the exact discount percentage, making it harder for consumers to directly price-compare, shifting focus to perceived volume."
                },
                offerRecommendation: offer,
                schedule
            },
            {
                persona: persona2,
                rationale: {
                    selectionReasoning: "Secondary target focused on high-propensity discount shoppers.",
                    audienceSize: "150,000 estimated users",
                    roasCalculation: "Driven by volume; expected 2.1x ROAS",
                    competitiveContext: "Aggressive pricing to match weekend mega-sales"
                },
                deepLogic: {
                    segmentCriteria: "These Deal Hunters have historically only purchased when discounts exceed 30%. They have a low baseline engagement rate and primarily respond to SMS.",
                    offerPsychology: "We are utilizing a FOMO (Fear Of Missing Out) flash-sale tactic. The absolute discount is high, but we limit the validity to 48 hours to force immediate action and clear out overstock inventory rapidly without cannibalizing premium buyers.",
                    roasMath: "Expected Reach: 150,000 users.\nEstimated CVR: 1.2%\nProjected Buyers: 1,800\nAverage Basket Size: ₹900\nTotal Gross Revenue: ₹1,620,000\nCalculated ROAS: 2.1x",
                    competitorAnalysis: "Other brands ignore dormant discount-seekers during mid-cycle sales. By running this off-cycle, we capture their wallet share when noise in the market is lower."
                },
                offerRecommendation: offer2,
                schedule: schedule2
            }
        ],
        moengageInputs: [
            {tool:'Copywriter', phase:'BUILD', icon:'✍️', input:`Campaign: ${offer.type}\nTone: ${persona.tone}`},
            {tool:'Predictive Segments', phase:'PREDICT', icon:'🔮', input:`Predict churn probability >70%`}
        ]
    };
}

function getPersona(c) {
    if (c.lifecycle==='churned'||c.lifecycle==='dormant') return {name:'Win-Back Target',icon:'🔄',tone:'Warm/Empathetic'};
    return {name:'Active Engaged',icon:'⚡',tone:'Persuasive'};
}

function getOffer(c, co, urgency) {
    const max = co.maxDiscount || 30;
    return {type:'Smart Bundle', details:'Buy 2 Get 1 Free', discount: Math.min(max, 15)};
}

function renderLocalResults(s) {
    document.getElementById('aiSourceBadge').innerHTML = `<span class="badge-dot local"></span> Generated by <strong>Local Rule Engine</strong> · ${new Date().toLocaleTimeString()} · <a href="#" onclick="document.getElementById('settingsOverlay').classList.add('visible');return false;" class="link">Switch to Gemini AI →</a>`;
    document.getElementById('insightsRow').style.display='none';
    document.getElementById('metricsSection').style.display='none';
    document.getElementById('risksSection').style.display='none';
    // Reuse AI renderer
    renderAIResults(s, collectAllData());
}

// ============================================
// Save & Compare
// ============================================
function initComparison() {
    document.getElementById('btnSaveStrategy').addEventListener('click', saveCurrentStrategy);
    document.getElementById('btnCompare').addEventListener('click', openCompareModal);
    document.getElementById('compareClose').addEventListener('click', () => document.getElementById('compareOverlay').classList.remove('visible'));
    document.getElementById('compareOverlay').addEventListener('click', e => { if(e.target===e.currentTarget) e.currentTarget.classList.remove('visible'); });
    document.getElementById('btnSavedStrategies').addEventListener('click', openCompareModal);
}

function saveCurrentStrategy() {
    if (!currentStrategy) return;
    const data = collectAllData();
    const label = `${data.company.brandName||'Brand'} — ${currentStrategy.persona?.name||'Segment'} (${currentStrategySource.toUpperCase()})`;
    savedStrategies.push({ label, strategy: currentStrategy, source: currentStrategySource, timestamp: new Date().toISOString(), data });
    localStorage.setItem('cma_strategies', JSON.stringify(savedStrategies));
    updateSavedCount();
    const btn = document.getElementById('btnSaveStrategy');
    btn.classList.add('saved');
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg> Saved!';
}

function updateSavedCount() {
    document.getElementById('savedCount').textContent = savedStrategies.length;
    document.getElementById('btnSavedStrategies').style.display = savedStrategies.length > 0 ? 'inline-flex' : 'none';
    document.getElementById('btnCompare').style.display = savedStrategies.length >= 2 ? 'inline-flex' : 'none';
}

async function openCompareModal() {
    if (savedStrategies.length < 2) { alert('Save at least 2 strategies to compare.'); return; }
    const overlay = document.getElementById('compareOverlay');
    const body = document.getElementById('compareBody');
    overlay.classList.add('visible');

    // Show selector
    body.innerHTML = `
        <p style="color:var(--text-secondary);margin-bottom:12px">Select 2 strategies to compare:</p>
        <div class="saved-strategies-list">${savedStrategies.map((s,i) => `
            <label class="saved-strategy-item"><input type="checkbox" value="${i}" class="compare-check">
            <div class="saved-strategy-info"><div class="saved-strategy-name">${esc(s.label)}</div><div class="saved-strategy-meta">${new Date(s.timestamp).toLocaleString()} · ${s.source}</div></div></label>
        `).join('')}</div>
        <button class="btn-primary" id="btnRunCompare" disabled>Compare Selected</button>`;

    const checks = body.querySelectorAll('.compare-check');
    const runBtn = document.getElementById('btnRunCompare');
    checks.forEach(c => c.addEventListener('change', () => {
        const selected = [...checks].filter(c => c.checked);
        if (selected.length > 2) { c.checked=false; return; }
        runBtn.disabled = selected.length !== 2;
    }));

    runBtn.addEventListener('click', async () => {
        const selected = [...checks].filter(c => c.checked).map(c => parseInt(c.value));
        const a = savedStrategies[selected[0]], b = savedStrategies[selected[1]];
        const useAI = getAIMode()==='ai' && !!getApiKey();

        if (useAI) {
            body.innerHTML = `<div class="compare-loading"><div class="research-spinner" style="display:block;width:24px;height:24px"></div><p style="color:var(--text-secondary)">Analyzing strategies with Gemini AI...</p></div>`;
            try {
                const resp = await fetch(`${API_BASE}/api/compare-strategies`, {
                    method:'POST', headers:{'Content-Type':'application/json'},
                    body: JSON.stringify({ apiKey:getApiKey(), strategyA:a.strategy, strategyB:b.strategy, labelA:a.label, labelB:b.label })
                });
                const result = await resp.json();
                if (!resp.ok) throw new Error(result.error);
                renderComparison(result.comparison, a, b);
            } catch(err) {
                body.innerHTML = `<div class="error-state" style="min-height:150px"><p class="error-message">${esc(err.message)}</p></div>`;
            }
        } else {
            renderBasicComparison(a, b);
        }
    });
}

function renderComparison(comp, a, b) {
    const body = document.getElementById('compareBody');
    const dims = (comp.dimensions||[]).map(d => `
        <div class="compare-dim">
            <div class="compare-dim-header"><span class="compare-dim-name">${esc(d.dimension)}</span><span class="compare-dim-winner">🏆 ${esc(d.winnerLabel)}</span></div>
            <div class="compare-bar-row"><span class="compare-bar-label">A</span><div class="compare-bar-track"><div class="compare-bar-fill a" style="width:${d.strategyAScore*10}%"></div></div><span class="compare-bar-score a">${d.strategyAScore}</span></div>
            <div class="compare-bar-row"><span class="compare-bar-label">B</span><div class="compare-bar-track"><div class="compare-bar-fill b" style="width:${d.strategyBScore*10}%"></div></div><span class="compare-bar-score b">${d.strategyBScore}</span></div>
            <div class="compare-dim-insight">${esc(d.insight)}</div>
        </div>`).join('');

    body.innerHTML = `
        <div class="compare-summary">${esc(comp.summary||'')}</div>
        <div class="compare-dimensions">${dims}</div>
        <div class="compare-section"><div class="compare-section-title">🔵 ${esc(a.label)} Strengths</div><ul>${(comp.strategyAStrengths||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
        <div class="compare-section"><div class="compare-section-title">🟣 ${esc(b.label)} Strengths</div><ul>${(comp.strategyBStrengths||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
        <div class="compare-section"><div class="compare-section-title">🔄 Cross-Learnings</div><ul>${(comp.crossLearnings||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul></div>
        <div class="compare-unified"><strong>💡 Unified Recommendation:</strong><br>${esc(comp.unifiedRecommendation||'')}</div>`;
}

function renderBasicComparison(a, b) {
    const body = document.getElementById('compareBody');
    const pa = a.strategy.persona||{}, pb = b.strategy.persona||{};
    const oa = a.strategy.offerRecommendation||{}, ob = b.strategy.offerRecommendation||{};
    body.innerHTML = `
        <div class="compare-summary">Comparing <strong>${esc(a.label)}</strong> vs <strong>${esc(b.label)}</strong> (local comparison — use Gemini AI for deeper analysis)</div>
        <table class="offer-table" style="width:100%"><thead><tr><th>Dimension</th><th>Strategy A</th><th>Strategy B</th></tr></thead><tbody>
            <tr><td>Persona</td><td>${pa.icon||''} ${pa.name||''}</td><td>${pb.icon||''} ${pb.name||''}</td></tr>
            <tr><td>Offer</td><td>${oa.type||''}</td><td>${ob.type||''}</td></tr>
            <tr><td>Discount</td><td>${oa.discount||0}%</td><td>${ob.discount||0}%</td></tr>
            <tr><td>Channels</td><td>${(a.strategy.channelMix||[]).map(c=>c.channel).join(', ')}</td><td>${(b.strategy.channelMix||[]).map(c=>c.channel).join(', ')}</td></tr>
        </tbody></table>`;
}

// ============================================
// Export
// ============================================
function initExport() {
    document.getElementById('btnExport').addEventListener('click', () => {
        if (!currentStrategy) return;
        const data = collectAllData();
        const s = currentStrategy;
        const brand = data.company.brandName || 'Brand';
        let md = `# Campaign Architecture — ${brand}\nGenerated: ${new Date().toLocaleString()} | Source: ${currentStrategySource}\n\n`;
        
        if (s.keyInsights?.length) { md += `## Executive Summary & Insights\n${s.keyInsights.map(i=>`- ${i}`).join('\n')}\n\n`; }
        
        (s.segments||[]).forEach((seg, i) => {
            md += `## 🧑‍🤝‍🧑 Segment ${i+1}: ${seg.persona?.icon||''} ${seg.persona?.name||''}\n`;
            md += `> **Tone:** ${seg.persona?.tone||''}\n>\n`;
            md += `> **Selection Rationale:** ${seg.rationale?.selectionReasoning||''}\n`;
            md += `> **Audience Size:** ${seg.rationale?.audienceSize||''}\n`;
            md += `> **ROAS/Metrics:** ${seg.rationale?.roasCalculation||''}\n`;
            md += `> **Competitor Context:** ${seg.rationale?.competitiveContext||''}\n\n`;
            
            md += `### Offer Strategy\n**Type:** ${seg.offerRecommendation?.type||''}\n**Details:** ${seg.offerRecommendation?.details||''}\n**Discount:** ${seg.offerRecommendation?.discount||0}%\n\n`;
            
            md += `### 7-Day Execution Schedule\n`;
            (seg.schedule||[]).forEach(d => {
                md += `- **${d.day}**:\n`;
                (d.activities||[]).forEach(a => { 
                    md += `  - [${(a.channel||'').toUpperCase()}] ${a.theme} at ${a.time||''}\n    _Prompt_: ${a.copywriterPrompt||''}\n`; 
                });
            });
            md += `\n---\n\n`;
        });
        
        md += `## MoEngage Inputs\n`;
        (s.moengageInputs||[]).forEach(t => { md += `\n### ${t.icon||''} ${t.tool} (${t.phase})\n\`\`\`\n${t.input}\n\`\`\`\n`; });

        const blob = new Blob([md], {type:'text/markdown'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `campaign-${brand.toLowerCase().replace(/\s+/g,'-')}-${new Date().toISOString().slice(0,10)}.md`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
    });
}
