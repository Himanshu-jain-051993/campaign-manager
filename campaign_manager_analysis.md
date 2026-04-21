# 🎯 Marketing Campaign Manager Agent — Enhanced Specification

## Executive Summary
This document enhances your original prompt with **missing data points**, **improved structure**, and a **complete MoEngage Merlin AI integration mapping** — everything you need to demonstrate AI PM thinking at the interview.

---

## 1. Missing Data Points You Should Add

> [!IMPORTANT]
> These are critical gaps in your original prompt that a seasoned interviewer would probe.

### A. Customer Details — Missing Fields

| Category | Missing Fields | Why It Matters |
|----------|---------------|----------------|
| **Behavioral** | App/web session duration, pages/screens per session, search queries within app | Reveals intent strength beyond just visits |
| **Lifecycle Stage** | New → Activated → Retained → Power User → Dormant → Churned | MoEngage's Predictive Segments can predict transitions |
| **Communication Preferences** | Opted-in channels (push/email/SMS/WhatsApp), DND hours, language preference | Hard constraint — can't message on opted-out channels |
| **Device & Platform** | iOS vs Android, browser type, notification permission status | Push won't work without OS-level permission |
| **Loyalty & Wallet** | Loyalty tier, wallet balance, reward points about to expire | High-urgency trigger for campaigns |
| **Cohort Tags** | First-purchase cohort month, acquisition source (organic/paid/referral) | Enables cohort-level campaign comparison |

### B. Market Details — Missing Fields

| Category | Missing Fields | Why It Matters |
|----------|---------------|----------------|
| **Competitor Price Intelligence** | Price comparison on top 50 SKUs vs competitors | Drives "price match" or "best deal" positioning |
| **Social & Sentiment** | Social media sentiment, trending hashtags, viral products | Real-time context for campaign themes |
| **Macroeconomic** | Inflation index, consumer confidence, fuel prices | Affects price sensitivity messaging |
| **Regulatory** | TRAI DND regulations, GDPR/privacy compliance windows, blackout dates | Hard constraint on when/how you can message |

### C. Company Details — Missing Fields

| Category | Missing Fields | Why It Matters |
|----------|---------------|----------------|
| **Inventory/Stock Levels** | Current stock, reorder point, overstock SKUs | Push overstock via offers; hide out-of-stock |
| **Margin Data** | Gross margin per SKU/category | Max discount = margin - min profit threshold |
| **Historical Campaign Performance** | Past campaign CTR, CVR, revenue per channel, unsubscribe rates | Feeds Merlin AI's learning for copy & timing |
| **Budget Constraints** | Channel-wise marketing budget, CAC targets, ROAS thresholds | Constrains which channels to prioritize |
| **A/B Test Library** | Past winning variants (subject lines, CTAs, imagery) | Merlin Copywriter uses winning keywords |

### D. Entirely New Category: **Customer Communication History**

| Field | Description |
|-------|-------------|
| Last message sent (per channel) | Avoid over-communication |
| Frequency capping status | Max messages/day/week already set |
| Last campaign engaged with | Continuity in messaging theme |
| Unsubscribe/complaint signals | Hard constraint — don't message unhappy users |
| In-app message fatigue score | Avoid banner blindness |

---

## 2. Improved Prompt Structure (Rewritten)

> [!TIP]
> This restructured prompt follows the MECE (Mutually Exclusive, Collectively Exhaustive) principle and maps cleanly to MoEngage's data model.

### SYSTEM PROMPT (for the AI Agent)

```
You are a Marketing Campaign Manager Agent for B2C e-commerce brands. 
You analyze multi-dimensional data to recommend personalized, omnichannel 
marketing campaigns. Your recommendations must be actionable within 
MoEngage's platform using Merlin AI tools.

You operate in three phases:
1. ANALYZE — Ingest and synthesize all input data
2. DECIDE — Make campaign strategy decisions  
3. PLAN — Generate a 7-day execution schedule with content prompts

Your outputs must include:
- Which segments to target and why
- Which products/categories to promote per segment
- What offer mechanics to use (discount %, BOGO, cashback, bundling)
- Which channels to use per segment (with DND/preference compliance)
- A day-by-day schedule with channel, time, theme, and content prompts
- MoEngage tool inputs for: Copywriter, Designer, Segment Assist, 
  Flow Assist, Campaign Decisioning, and Best Time to Send
```

### INPUT DATA SCHEMA

```json
{
  "customer_data": {
    "demographics": {
      "location": "city/state/country",
      "age_bracket": "18-24 | 25-34 | 35-44 | 45-54 | 55+",
      "gender": "M | F | Non-binary | Undisclosed",
      "segment_tags": ["high_value", "deal_seeker", "brand_loyal"],
      "lifecycle_stage": "new | activated | retained | power_user | dormant | churned",
      "language_preference": "en | hi | ta | ...",
      "device_platform": "iOS | Android | Web"
    },
    "purchase_history": {
      "total_orders": 0,
      "avg_order_value": 0.0,
      "last_purchase_date": "YYYY-MM-DD",
      "last_purchased_category": "",
      "top_categories": [],
      "purchase_frequency_days": 0,
      "price_sensitivity_score": "0.0-1.0 (1 = very price sensitive)",
      "return_rate": 0.0,
      "return_reasons": [],
      "nps_score": 0,
      "cart_abandonment_items": [],
      "wishlist_items": []
    },
    "behavioral": {
      "last_app_open": "YYYY-MM-DD HH:mm",
      "avg_session_duration_sec": 0,
      "preferred_visit_time": "morning | afternoon | evening | night",
      "recent_search_queries": [],
      "recently_viewed_categories": [],
      "notification_permission": true,
      "opted_in_channels": ["push", "email", "sms", "whatsapp", "in_app"]
    },
    "communication_history": {
      "last_message_per_channel": {},
      "messages_received_this_week": 0,
      "frequency_cap_remaining": 0,
      "last_campaign_engaged": "",
      "unsubscribe_signals": false,
      "fatigue_score": "0.0-1.0"
    },
    "loyalty": {
      "tier": "bronze | silver | gold | platinum",
      "points_balance": 0,
      "points_expiring_soon": 0,
      "wallet_balance": 0.0
    }
  },
  "market_data": {
    "competition": {
      "competitor_campaigns": ["description of active competitor offers"],
      "competitor_new_features": [],
      "price_comparison_insights": "",
      "market_share_trend": "growing | stable | declining"
    },
    "context": {
      "season": "summer | monsoon | festive | winter | back_to_school",
      "upcoming_events": ["event_name | date | relevance_score"],
      "trending_products": [],
      "social_sentiment": "positive | neutral | negative",
      "trending_hashtags": []
    },
    "collaborators": {
      "active_supplier_discounts": [],
      "supplier_fill_rate": 0.0,
      "avg_delivery_time_days": 0,
      "supplier_reviews_score": 0.0
    }
  },
  "company_data": {
    "product_catalog": {
      "new_products": [],
      "active_offers": [{"sku": "", "discount_pct": 0, "valid_until": ""}],
      "overstock_skus": [],
      "out_of_stock_skus": [],
      "margin_by_category": {}
    },
    "sales_targets": {
      "quarterly_target": 0,
      "yearly_target": 0,
      "current_quarter_sales": 0,
      "gap_to_target": 0,
      "max_discount_per_sku": {}
    },
    "campaign_history": {
      "past_campaigns": [
        {
          "name": "",
          "channel": "",
          "ctr": 0.0,
          "cvr": 0.0,
          "revenue": 0,
          "unsubscribe_rate": 0.0,
          "winning_subject_line": "",
          "winning_cta": ""
        }
      ]
    },
    "budget": {
      "total_marketing_budget": 0,
      "budget_per_channel": {},
      "target_cac": 0,
      "target_roas": 0.0
    }
  }
}
```

---

## 3. MoEngage Merlin AI Tool Mapping

> [!NOTE]
> This is the key section that demonstrates your understanding of MoEngage's product. Map every agent output to a specific Merlin AI tool.

```mermaid
graph LR
    A[Campaign Manager Agent] --> B[01 BUILD Tools]
    A --> C[02 DECISION Tools]
    A --> D[03 PREDICT Tools]
    
    B --> B1[Copywriter]
    B --> B2[Designer]
    B --> B3[Segment Assist]
    B --> B4[Flow Assist]
    B --> B5[Jinja Assist]
    
    C --> C1[Offer Decisioning]
    C --> C2[Campaign Decisioning]
    
    D --> D1[Predictive Segments]
    D --> D2[Product Recommendations]
    D --> D3[Best Time to Send]
    D --> D4[Next Best Channel]
    D --> D5[Intelligent Path Optimizer]
```

### Tool-by-Tool Input Mapping

| MoEngage Tool | Agent Inputs Required | Example Output |
|---|---|---|
| **Copywriter** | Product to promote, target segment persona, voice/tone (FOMO/Persuasive/Informative), high-performing keywords from past campaigns, channel constraints (push=60 chars, email=subject+body), language, personalization tokens | `"🔥 [Name], your wishlist item is 40% off — only 3 left! Tap to grab it before midnight"` |
| **Designer** | Product image URLs, campaign theme, banner dimensions (push/in-app/email), color palette from brand guide, promotional text overlay, CTA text | Banner image prompt: `"Generate a festive Diwali sale banner for electronics with gold & purple theme, showing 40% off text"` |
| **Segment Assist** | Natural language segment description derived from customer data analysis | `"Users who purchased electronics in last 30 days AND have cart abandonment > 2 items AND are in Gold loyalty tier"` |
| **Flow Assist** | Campaign goal, channels to use, trigger events, wait conditions, branch logic | `"Create a 3-step abandoned cart recovery flow: Push (2hrs) → Email (24hrs) → WhatsApp (48hrs) with exit on purchase"` |
| **Jinja Assist** | Personalization block requirements: product recommendations, dynamic pricing, countdown timers | `"Build a recommendation block showing user's top 3 wishlist items with current price and discount badge"` |
| **Offer Decisioning** | Available offers, guardrails (loyalty tier, max exposure), schedule, capping rules (per-user, overall) | Config: `{offerings: ["30% off", "BOGO", "Free shipping"], guardrail: "Gold tier only", user_cap: 2}` |
| **Campaign Decisioning** | Decisioning agent type (Repeat/Acquisition/Churn Prevention/Cross-sell), campaigns to evaluate, channels, frequency, timing constraints | Agent: `"Repeat Purchase" → evaluates 3 campaigns → selects best channel+time per user` |
| **Predictive Segments** | Historical behavioral data, prediction goal (churn/conversion/uninstall) | `"Users with >70% probability of churning in next 14 days"` |
| **Product Recommendations** | User interaction history, product catalog, recommendation model type | `"Collaborative filtering: Users who bought X also bought Y"` |
| **Best Time to Send** | Channel (Push/Email/SMS), last 60 days of user interaction timestamps | Automated: MoEngage calculates optimal hourly bucket per user |
| **Next Best Channel** | User's channel engagement history, opt-in status | Automated: MoEngage ranks channels by predicted engagement |

---

## 4. Key Decisions Framework (Enhanced)

Your agent should make decisions using this priority framework:

### Decision 1: WHAT to promote (Product/Category Selection)

```
Priority Score = 
  (Margin Weight × Category Margin) + 
  (Affinity Weight × User Category Affinity) + 
  (Urgency Weight × Stock/Offer Urgency) + 
  (Gap Weight × Sales Target Gap)
  
Where:
- High margin + user affinity → Primary push
- Overstock items → Add as secondary offer
- Out-of-stock → Exclude automatically
- Competitor-matched SKUs → Price-match messaging
```

### Decision 2: WHAT to offer (Offer Mechanics)

| User Segment | Recommended Offer Type | Rationale |
|---|---|---|
| Price-sensitive + High AOV | Cashback / Reward points | Preserves perceived value |
| Deal-seeker + Low frequency | Deep discount (30%+) | Reactivation requires strong hook |
| Brand-loyal + High frequency | Early access / Exclusive | Status-driven, no discounting needed |
| New user + Cart abandoned | Free shipping + Time-bound coupon | Reduce friction, create urgency |
| Churning user | Win-back bundle (discount + gift) | Maximum incentive to retain |

### Decision 3: Duration & Timing

```
Offer Duration = f(
  urgency_level,        // flash sale (4hrs) → weekly sale (7 days)
  inventory_level,      // low stock = shorter window
  competitive_pressure, // match competitor timing
  event_proximity       // festive = build anticipation 3-5 days before
)
```

---

## 5. 7-Day Schedule Template with Content Prompts

### Channel Mix Rules (Anti-Overcommunication)

| Rule | Constraint |
|---|---|
| Max messages/day/user | 2 (across all channels) |
| Max push notifications/week | 5 |
| Max emails/week | 3 |
| Max WhatsApp/week | 2 |
| Min gap between messages | 4 hours |
| DND hours | 9 PM - 9 AM (configurable by user timezone) |
| Fatigue score threshold | Don't message if fatigue > 0.7 |

### Sample 7-Day Schedule Structure

| Day | Channel | Time | Theme | Segment | Content Prompt for Merlin Copywriter |
|---|---|---|---|---|---|
| Day 1 (Mon) | Push | Best Time (AI) | Discovery | High-intent browsers | `"Write a push notification (max 60 chars) for users who browsed [category] but didn't buy. Tone: Curious. Include product name. Use keyword: 'trending'"` |
| Day 1 (Mon) | Email | 10 AM | New Arrivals | All active users | `"Write an email subject line + 3-line body introducing [new product]. Tone: Exciting. Include CTA 'Shop Now'. Personalize with [first_name]"` |
| Day 2 (Tue) | In-App | On app open | Social Proof | Repeat buyers | `"Write an in-app message showing '[X] people bought this today'. Tone: FOMO. Include product image and 'Limited Stock' badge"` |
| Day 3 (Wed) | WhatsApp | 11 AM | Exclusive Offer | Gold tier loyalty | `"Write a WhatsApp message (max 160 chars) offering exclusive early access to [sale]. Tone: VIP/Exclusive. Include deeplink"` |
| Day 4 (Thu) | Push | Best Time (AI) | Cart Recovery | Cart abandoners (>24hrs) | `"Write a cart recovery push. Mention [item_name] and [discount]%. Tone: Urgent. Keyword: 'waiting for you'"` |
| Day 5 (Fri) | Email | 6 PM | Weekend Preview | Deal seekers | `"Write a weekend sale email with subject line creating anticipation. List top 3 deals with crossed-out prices. Tone: Excitement"` |
| Day 6 (Sat) | Push + In-App | 10 AM | Flash Sale | All segments | `"Write a flash sale push: '[X] hours left' format. Tone: Urgency/FOMO. Include countdown reference"` |
| Day 7 (Sun) | Email | 10 AM | Recap + Loyalty | Purchasers this week | `"Write a thank-you email acknowledging purchase of [item]. Suggest 2 complementary products. Tone: Warm. Include loyalty points earned"` |

---

## 6. Agent Architecture (for Interview Discussion)

```mermaid
flowchart TB
    subgraph INPUT ["📥 DATA INGESTION"]
        A1[Customer CDP Data]
        A2[Market Intelligence API]
        A3[Company Sales/Inventory API]
        A4[MoEngage Historical Campaign Data]
    end
    
    subgraph ANALYZE ["🔍 ANALYSIS ENGINE"]
        B1[Customer Segmentation<br/>→ Segment Assist]
        B2[Product-Customer<br/>Affinity Matrix]
        B3[Competitor Gap<br/>Analysis]
        B4[Sales Target<br/>Gap Calculator]
    end
    
    subgraph DECIDE ["🧠 DECISION ENGINE"]
        C1[Product Selection<br/>Priority Scorer]
        C2[Offer Mechanics<br/>Optimizer]
        C3[Channel Mix<br/>Optimizer<br/>→ Next Best Channel]
        C4[Budget Allocator]
    end
    
    subgraph PLAN ["📋 EXECUTION PLANNER"]
        D1[7-Day Schedule<br/>Generator]
        D2[Content Prompt<br/>Generator<br/>→ Copywriter]
        D3[Creative Brief<br/>Generator<br/>→ Designer]
        D4[Flow Builder<br/>→ Flow Assist]
    end
    
    subgraph EXECUTE ["🚀 MOENGAGE EXECUTION"]
        E1[Merlin AI Copywriter]
        E2[Merlin AI Designer]
        E3[Campaign Decisioning Agent]
        E4[Best Time to Send]
        E5[Predictive Segments]
    end
    
    INPUT --> ANALYZE --> DECIDE --> PLAN --> EXECUTE
```

---

## 7. What This Agent Demonstrates to MoEngage Interviewers

> [!TIP]
> Frame your answer around these PM competencies:

| Competency | How This Agent Demonstrates It |
|---|---|
| **Product Thinking** | End-to-end agent maps to MoEngage's actual product architecture (BUILD → DECIDE → PREDICT) |
| **Data-Driven Decisioning** | Every recommendation is traceable to a specific data input |
| **Customer Empathy** | Anti-overcommunication rules, DND respect, fatigue scoring |
| **AI/ML Understanding** | Predictive segments, multi-armed bandits, collaborative filtering |
| **Revenue Orientation** | Margin-aware offer optimization, ROAS targeting, CAC constraints |
| **Platform Expertise** | Direct mapping to Merlin AI tools shows you studied the product |
| **Scalability Thinking** | Works across segments, categories, brands — not just one campaign |

---

## 8. Additional Suggestions

> [!WARNING]
> These are differentiators that could set you apart from other candidates.

1. **Feedback Loop**: Add a post-campaign analysis phase where the agent ingests campaign performance metrics and self-corrects for next week's plan
2. **Guardrails UI**: Show how a marketer sets boundaries (max discount, forbidden categories, brand tone) so the AI operates within safe limits
3. **Explainability**: Every recommendation should have a "Why?" tooltip — e.g., "Recommending cashback over discount because this user is brand-loyal with low price sensitivity"
4. **Multi-Brand Support**: Show how the same agent framework works for Amazon (marketplace) vs. Nykaa (D2C) with different data availability
5. **Compliance Layer**: Auto-check against TRAI regulations for SMS, CAN-SPAM for email, and platform-specific push limits
