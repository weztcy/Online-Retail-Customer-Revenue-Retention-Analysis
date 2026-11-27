# Portfolio Project Data — Online Retail Customer & Revenue Retention Analysis

- **Category:** `data-analysis` (`Data Analytics`)
- **Accent Color:** `emerald`
- **Target Assets Folder:** `public/images/projects/online_retail_customer_revenue/`
- **Required Local Images:** `banner.webp`, `slide01.webp` .. `slide15.webp`

## TypeScript Data (`ProjectCaseStudy`)

```typescript
{
  "id": "online-retail-customer-revenue-retention-analysis",
  "code": "PRO-108 // DA-30",
  "title": "Online Retail Customer & Revenue Retention Analysis",
  "category": "data-analysis",
  "categoryLabel": "Data Analytics",
  "year": "2026",
  "status": "Completed",
  "accentColor": "emerald",
  "repoUrl": "https://github.com/weztcy/Online-Retail-Customer-Revenue-Retention-Analysis",
  "license": "MIT License",
  "banner": "/images/projects/online_retail_customer_revenue/banner.webp",
  "summary": "End-to-end retention, cohort, RFM, and cancellation leakage analysis across 1.03M UK online retail records with an interactive analytics dashboard.",
  "projectDescription": "Audits 1,067,371 UK online retail transactions (2009-2011) using Python, SciPy, and Parquet pipelines to quantify £19.00M Net Revenue, £1.46M cancellation leakage, M1-M18 cohort retention, rank-based RFM segments, and non-parametric UK vs. international gaps in an interactive dashboard.",
  "architectureSummary": "Raw UCI Online Retail II CSV -> Non-destructive Python Cleaning & Audit Flags -> Parquet Cohort/RFM/KPI Tables -> FastAPI Service -> Next.js Interactive Dashboard",
  "techStack": [
    "Python",
    "Pandas",
    "NumPy",
    "SciPy",
    "PyArrow",
    "Scikit-learn",
    "FastAPI",
    "Uvicorn",
    "Next.js",
    "React",
    "TypeScript",
    "Tailwind CSS",
    "Recharts",
    "Playwright"
  ],
  "telemetryMatrix": {
    "projectType": "Code-Based Data Analytics & BI App",
    "targetPlatform": "Python Pipeline & Next.js Dashboard",
    "primaryDomain": "E-Commerce & B2B Giftware Retention",
    "architecturePipeline": "CSV -> Parquet -> FastAPI -> Next.js",
    "testingAndAudit": "Verified",
    "projectStatus": "Completed",
    "projectYear": "2026"
  },
  "dataAnalyticsProjectInfo": {
    "projectType": "Cohort Retention, RFM & Interactive BI Study",
    "developmentStatus": "Completed",
    "analysisYear": "2026",
    "dataDomain": "E-Commerce & B2B Giftware Retail",
    "projectCategory": "Data Analytics"
  },
  "dataAnalyticsBusinessContext": "A UK-based online giftware and homeware retailer serves retail and B2B wholesale buyers across 43 regions with sharp Q4 seasonality. With 19,494 cancellation rows, 22.77% guest transactions, and stagnant +1.05% YoY growth, leadership needs net-revenue retention visibility to curb churn and leakage.",
  "dataAnalyticsAnalyticalObjectives": [
    {
      "title": "Reconcile Gross vs. Net Revenue Performance",
      "description": "Isolate valid sales, credit-note cancellations, and bad-debt adjustments to quantify true Net Revenue and apples-to-apples YoY growth (Jan-Nov 2010 vs. Jan-Nov 2011).",
      "targetMetric": "Net Revenue & Cancellation Rate (%)"
    },
    {
      "title": "Quantify Multi-Horizon Cohort Retention",
      "description": "Measure weighted active customer retention and Net Revenue Retention across mature cohorts from Month 1 through Month 18 excluding partial December 2011 bias.",
      "targetMetric": "M1-M18 Customer & Revenue Retention"
    },
    {
      "title": "Segment Customer Value & Pareto Concentration",
      "description": "Classify all 5,878 identified purchasing accounts into 8 RFM behavioral segments and measure top-decile revenue concentration across accounts and SKUs.",
      "targetMetric": "Top 10% / 20% Pareto Revenue Share"
    },
    {
      "title": "Evaluate Domestic vs. International Economics",
      "description": "Test statistically whether non-UK international buyers exhibit higher Net AOV, distinct order frequency, or differing repeat purchase behavior compared with UK buyers.",
      "targetMetric": "Median Net AOV & Repeat Purchase Rate"
    },
    {
      "title": "Pinpoint Operational Cancellation Drivers",
      "description": "Identify specific SKUs, non-merchandise fee credits, instant mega-order reversals, and customer segments driving the highest cancellation leakage.",
      "targetMetric": "Recovered Revenue & Leakage Share"
    }
  ],
  "dataAnalyticsDatasetOverview": {
    "dataSource": "UCI Online Retail II Transaction Log (online_retail_II.csv)",
    "dataPeriod": "Dec 1, 2009 - Dec 9, 2011",
    "recordsCount": "1,067,371 Raw / 1,033,036 Cleaned Rows",
    "variablesCount": "8 Raw Columns / 24 Transformed Columns",
    "description": "Line-item invoice transaction log covering 53,628 unique invoices, 5,304 stock codes, 5,942 raw customer IDs (5,878 with valid sales), and 43 countries/territories across UK retail and international B2B wholesale orders."
  },
  "dataAnalyticsDataPreparation": [
    {
      "step": "01",
      "title": "Exact Duplicate Removal",
      "description": "Identified and removed 34,335 exact 8-column duplicate rows (3.22%), reducing the dataset from 1,067,371 to 1,033,036 unique records without altering raw source data.",
      "badge": "Deduplication"
    },
    {
      "step": "02",
      "title": "SKU-Mode Description Imputation",
      "description": "Recovered 3,910 missing product descriptions using the modal valid description per StockCode and tagged 365 unmapped rows as Unknown Product.",
      "badge": "Imputation"
    },
    {
      "step": "03",
      "title": "Non-Destructive Transaction Classification",
      "description": "Classified all 1,033,036 rows into valid merchandise sales, non-merchandise fees, cancellations, zero-price write-offs, bad-debt adjustments, and 1 anomaly.",
      "badge": "Audit Tagging"
    },
    {
      "step": "04",
      "title": "Geography & Customer Scope Normalization",
      "description": "Mapped legacy country codes (EIRE to Ireland, RSA to South Africa), grouped 43 regions into 4 macro tiers, and flagged 22.77% guest rows via nullable Int64 IDs.",
      "badge": "Standardization"
    },
    {
      "step": "05",
      "title": "Rank-Based RFM & Cohort Panel Engineering",
      "description": "Applied rank-first quintile binning to handle frequency/recency ties across 5,878 customers and built a 325-cell monthly cohort panel with partial Dec 2011 flags.",
      "badge": "Feature Engineering"
    }
  ],
  "analyticalMethodology": {
    "summary": "Non-destructive cleaning isolates valid sales and credit-note cancellations to reconcile £19.00M Net Revenue. Weighted cohort retention (M0-M18), rank-based quintile RFM segmentation, Pareto concentration curves, and non-parametric Mann-Whitney U, Chi-Square, and Spearman tests quantify retention drivers.",
    "methods": [
      {
        "name": "Net Revenue & Leakage Accounting",
        "description": "Reconciles Gross Sales Revenue (£20.47M) against 8,291 credit-note cancellations (-£1.46M) while isolating -£147.61K bad-debt adjustments and comparing Jan-Nov YoY performance.",
        "badge": "Revenue Audit"
      },
      {
        "name": "Weighted Monthly Cohort Retention",
        "description": "Computes cohort-size-weighted Customer Retention and Net Revenue Retention across M1, M3, M6, M12, and M18 while excluding partial December 2011 observations.",
        "badge": "Cohort Analysis"
      },
      {
        "name": "Rank-Based Quintile RFM Segmentation",
        "description": "Assigns deterministic 1-5 quintile scores for Recency, Frequency, and Net Monetary to segment 5,878 active buyers into 8 actionable lifecycle tiers.",
        "badge": "RFM Modeling"
      },
      {
        "name": "Non-Parametric Hypothesis Testing",
        "description": "Uses two-sided Mann-Whitney U tests, Chi-Square independence tests, and Spearman rank correlations via SciPy to validate skewed B2B vs. retail group differences.",
        "badge": "Statistical Testing"
      }
    ]
  },
  "analysisWorkflow": {
    "summary": "Ten-stage reproducible analytical pipeline progressing from business framing and raw log profiling through statistical validation, interactive web dashboarding, and executive presentation.",
    "steps": [
      {
        "stepNumber": "01",
        "phase": "Business Understanding",
        "title": "Problem Framing & KPI Definition",
        "description": "Defined 5 core business questions, Net Revenue vs. cancellation formulas, and scope boundaries for guest orders and partial December 2011 data."
      },
      {
        "stepNumber": "02",
        "phase": "Data Understanding",
        "title": "Schema & Granularity Inspection",
        "description": "Audited 1,067,371 raw CSV line items, data types, invoice prefixes (C/A), and hierarchical relationships across 53,628 invoices and 43 countries."
      },
      {
        "stepNumber": "03",
        "phase": "Data Profiling",
        "title": "Quality Metrics & Outlier Audit",
        "description": "Quantified 3.22% exact duplicates, 22.77% missing Customer IDs, and two instant-reversal mega-orders totaling £245.65K."
      },
      {
        "stepNumber": "04",
        "phase": "Data Cleaning",
        "title": "Deduplication & Audit Classification",
        "description": "Removed 34,335 duplicates, imputed 3,910 missing SKU descriptions, and tagged all 1,033,036 rows by record type into Parquet."
      },
      {
        "stepNumber": "05",
        "phase": "Data Transformation",
        "title": "Analytical Table & Feature Generation",
        "description": "Generated monthly KPI, customer RFM, cohort retention, country summary, and product summary Parquet datasets."
      },
      {
        "stepNumber": "06",
        "phase": "Exploratory Analysis",
        "title": "Skewness, Seasonality & Cadence EDA",
        "description": "Identified heavy right-skewness (monetary skewness 26.72), Q4 November peaks, and Tuesday-Thursday B2B weekday activity."
      },
      {
        "stepNumber": "07",
        "phase": "Statistical Analysis",
        "title": "Hypothesis Testing & Pareto Modeling",
        "description": "Executed Mann-Whitney U, Chi-Square, and Spearman correlation tests alongside Pareto decile and SKU leakage decomposition."
      },
      {
        "stepNumber": "08",
        "phase": "Data Visualization",
        "title": "FastAPI & Next.js Dashboard Build",
        "description": "Built a filterable dark-mode analytics web application and verified high-DPI full-page and 16:9 PNG exports."
      },
      {
        "stepNumber": "09",
        "phase": "Insight Generation",
        "title": "Strategic Action Plan Synthesis",
        "description": "Translated quantitative findings into four prioritized recommendations with target segments, timelines, and monitoring KPIs."
      },
      {
        "stepNumber": "10",
        "phase": "Executive Reporting",
        "title": "15-Slide Presentation Delivery",
        "description": "Compiled verified insights, cohort/RFM visuals, and a 90-day operational roadmap into PPTX and PDF executive decks."
      }
    ]
  },
  "dataAnalyticsPresentationSlides": [
    {
      "slideNumber": 1,
      "title": "Cover: Online Retail Customer & Revenue Retention Analysis",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide01.webp"
    },
    {
      "slideNumber": 2,
      "title": "Executive Summary",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide02.webp"
    },
    {
      "slideNumber": 3,
      "title": "Business Context & Problem Statement",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide03.webp"
    },
    {
      "slideNumber": 4,
      "title": "Business Objectives & Analytical Questions",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide04.webp"
    },
    {
      "slideNumber": 5,
      "title": "Dataset Overview & Scope",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide05.webp"
    },
    {
      "slideNumber": 6,
      "title": "Data Quality & Preparation",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide06.webp"
    },
    {
      "slideNumber": 7,
      "title": "Analytical Methodology & Approach",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide07.webp"
    },
    {
      "slideNumber": 8,
      "title": "Overall Performance Overview",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide08.webp"
    },
    {
      "slideNumber": 9,
      "title": "Key Findings I: Trends & Cancellations",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide09.webp"
    },
    {
      "slideNumber": 10,
      "title": "Key Findings II: Cohort Retention",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide10.webp"
    },
    {
      "slideNumber": 11,
      "title": "Key Findings III: RFM & Geography",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide11.webp"
    },
    {
      "slideNumber": 12,
      "title": "Business Insights & Implications",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide12.webp"
    },
    {
      "slideNumber": 13,
      "title": "Business Recommendations & Action Plan",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide13.webp"
    },
    {
      "slideNumber": 14,
      "title": "Conclusion & Next Steps",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide14.webp"
    },
    {
      "slideNumber": 15,
      "title": "Appendix: Supporting Information",
      "imageUrl": "/images/projects/online_retail_customer_revenue/slide15.webp"
    }
  ],
  "dataAnalyticsKeyFindings": [
    {
      "metricValue": "£19.00M",
      "metricLabel": "Net Revenue",
      "title": "7.15% Cancellation Erosion Against Gross Sales",
      "description": "Across 40,076 valid orders generating £20.47M in Gross Revenue, 8,291 credit-note invoices eroded £1.46M (7.15%), including two instant-reversal wholesale orders worth £245.65K.",
      "impactTag": "Revenue Quality"
    },
    {
      "metricValue": "+1.05%",
      "metricLabel": "YoY Net Growth",
      "title": "Stagnant Annual Growth Masked by Returning Buyers",
      "description": "Apples-to-apples Net Revenue between Jan-Nov 2010 (£8.47M) and Jan-Nov 2011 (£8.56M) grew just +1.05%, while 88.5% of November 2011 active buyers were returning accounts.",
      "impactTag": "Growth Momentum"
    },
    {
      "metricValue": "33.86%",
      "metricLabel": "M12 Revenue Retention",
      "title": "Steep M1 Drop-Off Followed by High-Value Expansion",
      "description": "Weighted customer retention falls to 23.45% at M1 before stabilizing at 22.69% in M12, where surviving accounts expand spend to 33.86% of initial cohort Net Revenue.",
      "impactTag": "Cohort Retention"
    },
    {
      "metricValue": "76.90%",
      "metricLabel": "Top 20% Pareto Share",
      "title": "Extreme Revenue Concentration & VIP Churn Exposure",
      "description": "The top 20% of accounts (1,176 buyers) drive 76.90% of identified Net Revenue and Champions contribute 69.70% (£11.40M), while 224 Can't Lose Them accounts (£831.86K) sit dormant.",
      "impactTag": "RFM Concentration"
    },
    {
      "metricValue": "+56.5%",
      "metricLabel": "Intl Median AOV Gap",
      "title": "Higher International Basket Value With Equal Loyalty",
      "description": "Non-UK customers spend a median Net AOV of £407.34 vs. £260.22 in the UK (Mann-Whitney p = 1.47e-40) while maintaining equivalent repeat purchase rates (71.78% vs. 72.45%).",
      "impactTag": "Market Expansion"
    }
  ],
  "recommendationsAndConclusion": {
    "recommendations": [
      {
        "title": "Wholesale Order Validation Gate & Fee Audit",
        "action": "Enforce two-step order confirmation above 5,000 units or £10,000 and segregate Manual/AMAZONFEE credits to prevent instant mega-reversals and reduce cancellation leakage below 5.0%.",
        "priority": "HIGH"
      },
      {
        "title": "Targeted Win-Back for Can't Lose Them Accounts",
        "action": "Deploy personalized account outreach and pre-Q4 seasonal restock incentives to the 224 dormant high-frequency accounts (£831.86K historical spend) to recover £125K-£165K annually.",
        "priority": "HIGH"
      },
      {
        "title": "30-Day M1 Onboarding & Guest Account Conversion",
        "action": "Automate day-21 and day-30 reorder reminders with top SKU bundles (22423, 85123A) and checkout registration incentives to raise M1 retention toward 27%-29% and shrink guest share.",
        "priority": "MEDIUM"
      },
      {
        "title": "European B2B Export Expansion Tiers",
        "action": "Launch carton-volume pricing and consolidated shipping tiers for Netherlands, Germany, France, and Ireland timed to Tuesday-Thursday B2B buying peaks to scale international Net Revenue.",
        "priority": "STRATEGIC"
      }
    ],
    "conclusion": "While repeat buyers drive 72.39% of identified accounts and M12 revenue retention reaches 33.86%, top-line YoY growth stalled at +1.05% due to M1 churn (76.55%) and £1.46M in cancellations. Prioritizing order validation, M1 onboarding, VIP win-backs, and European B2B expansion unlocks sustainable growth."
  },
  "dataAnalyticsSupportingFiles": [
    {
      "name": "01_profile_and_clean.py",
      "format": "PY"
    },
    {
      "name": "02_transform_and_analyze.py",
      "format": "PY"
    },
    {
      "name": "online_retail_II_cleaned.parquet",
      "format": "PARQUET"
    },
    {
      "name": "online_retail_II_customer_rfm.parquet",
      "format": "PARQUET"
    },
    {
      "name": "online_retail_II_cohort_retention.parquet",
      "format": "PARQUET"
    },
    {
      "name": "analysis_results.json",
      "format": "JSON"
    },
    {
      "name": "dashboard/python/backend/main.py",
      "format": "PY"
    },
    {
      "name": "dashboard_full-page.png",
      "format": "PNG"
    },
    {
      "name": "Retail Retention Analysis.pptx",
      "format": "PPTX"
    },
    {
      "name": "Retail Retention Analysis.pdf",
      "format": "PDF"
    }
  ]
}
```
