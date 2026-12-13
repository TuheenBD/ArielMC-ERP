# ArielMC Digital Ecosystem & Platform Registry

> **Classification:** Internal Back-End Operational Reference  
> **Legal Entity:** Ariel Marketing & Communications Limited (`ArielMC`)  
> **Last Updated:** 2026-12-13

---

## 1. Google Business Manager & Google Merchant Center

| Service | Identifier / Configuration | Status / Notes |
| :--- | :--- | :--- |
| **Google Business Manager** | Account Name: `Ariel Marketing & Communications` | Active (`https://business.google.com/`) |
| **Business Manager ID** | `om-4053635736322109904` | Linked to Merchant Center |
| **Google Merchant Center** | Merchant ID: `5926140288` | Linked under Business Manager |
| **Claimed Website** | `https://arielmc.com` (canonical `https://www.arielmc.com`) | Verified |

### Configured Shipping & Return Governance (United States Profile)
* **Shipping Profile (`United States`, `USD`)**:
  * **Handling Time**: `5–7 business days` (`Mon – Sat`)
  * **Transit Time**: `5–9 business days` (`Mon – Sat`, DHL / FedEx International Express from Dhaka DAC)
  * **Total Estimated Delivery**: `10–16 business days`
  * **Shipping Cost**: Flat rate **`$55.00 USD`** *(aligned with top-tier USA & Canada DHL/FedEx air pass-through rate `$42–$55` in `assets/sample-cart.js`)*
* **Return Policy (`https://www.arielmc.com/return-policy`)**:
  * **Returns Scope**: Defective & non-conforming products only (`±2 mm` dimensional variance, `ΔE > 1.5`, or transit damage)
  * **Exchanges**: Accepted (zero-charge remake / replacement)
  * **Product Condition**: Only new / unused products
  * **Return Window**: `30 days` from confirmed delivery
  * **Return Method**: By mail (DHL / FedEx) with prepaid `Download and print` label
  * **Restocking Fee**: `$0` (`No cost`)
  * **Return Shipping Cost (Defects)**: `$0` (covered by ArielMC)
  * **Refund Processing Time**: `7 days` (`5–7 business days`)

### Product Feed Strategy (`Do It Later` Governance Decision — 2026-12-07)
* **Strategic Decision**: Product catalog upload was intentionally deferred during initial Merchant Center onboarding (`Do it later`) rather than triggering `"Use AI to add products"` (BETA) or publishing B2B RFQ pages into retail Shopping surfaces.
* **Reason**: `ArielMC` operates an institutional B2B RFQ / Wholesale FOB (`T/T`, `L/C`) and Sample Kit workflow rather than instant B2C credit-card checkout. Submitting B2B quote pages without instant retail checkout triggers automated `"Misrepresentation"` / `"Unsupported shopping experience"` flags in Merchant Center.
* **Future Activation Readiness**: All **79 SKUs** in `arielmc-website/assets/catalog-data.js` and `arielmc-catalog/data/mockProducts.ts` contain structured pricing, descriptions, images, and Schema.org `Product` markup. If direct online checkout (e.g., Stripe Sample Kit checkout) is launched later, generate `https://www.arielmc.com/merchant-feed.xml` and attach via **"Add products from a file"** with feed label `ARIELMC-GLOBAL`.

---

## 2. Search Console, Webmaster, Indexing & Telemetry Registry

| Platform / Property | Identifier / Endpoint | Notes |
| :--- | :--- | :--- |
| **Google Search Console** | Domain Property: `arielmc.com` | Verification file: `googleb041e97ce8c99732.html` |
| **Google Analytics 4 (`www`)** | `G-R6S5B6KP68` | Active across all HTML templates |
| **Google Analytics 4 (`catalog`)** | `G-Z4J5J51MR9` | Active in `arielmc-catalog/app/layout.tsx` |
| **Microsoft Clarity (`www`)** | `zi6xg13xjl` | Dedicated to `www.arielmc.com` |
| **Microsoft Clarity (`catalog`)** | `zi8crt3008` | Dedicated to `catalog.arielmc.com` |
| **Bing Webmaster Tools** | `521EFA0AED960EDEE9F2592E27D30322` | `BingSiteAuth.xml` + `msvalidate.01` meta tag |
| **IndexNow Protocol Key** | `64a655c9272248979d9be4b2d431155a` | Live at `/64a655c9272248979d9be4b2d431155a.txt` on `www` and `catalog` |
| **Sitemaps** | `https://www.arielmc.com/sitemap.xml`<br>`https://catalog.arielmc.com/sitemap.xml`<br>`https://energy.arielmc.com/sitemap.xml` | Canonical clean URLs only (zero `.html` links) |

### Configured GA4 Key Events (Deployed 2026-12-08)
* **`generate_lead`** *(Primary Key Event)*: Fires on verified submission across `/contact` (Quick Inquiry & Detailed RFQ Brief), `/specimen-box` (\$50 Sample Box Order, `value: 50`), and `catalog.arielmc.com` Export Tray (Bespoke PDF Dossier, Sample Dispatch, Formal RFQ).
* **`add_to_cart`**: Fires when adding any SKU to the Sample Kit (`assets/sample-cart.js`).
* **`begin_checkout`**: Fires when clicking *Request Sample Kit Proforma* in the Sample Kit drawer.
* **`whatsapp_click` / `email_click` / `file_download` / `catalog_dossier_export`**: Global delegated click & catalog PDF export telemetry across all website and catalog pages.

---

## 3. Infrastructure & DNS Routing Guardrail
* **Authoritative Nameservers**: Managed on **Hostinger** (`ns1.dns-parking.com`, `ns2.dns-parking.com`).
* **CRITICAL RULE**: **Never switch root nameservers to Vercel**, as doing so breaks Hostinger corporate MX email routing (`mx1.hostinger.com`, `mx2.hostinger.com`) and Railway-hosted `os.arielmc.com`. Use DNS CNAME/A records only.

---

## 4. ArielMC Data Lab — Auxiliary R&D Compute & Research Tooling (2026-12-13)

| Resource / Tool | Configuration / Location | Approved Scope & Governance |
| :--- | :--- | :--- |
| **Kaggle Notebooks** *(Google)* | Back-pocket `$0` cloud Python scratchpad (`~330 GB RAM / 96 CPU` on TPU VM or `T4 x2` GPU; phone verification & weekly quotas apply) | **Approved:** One-off heavy Python crunching (large B2B lead/trade CSVs, CBAM datasets), solar irradiance/yield ML prototypes (`Ariel - SaaS™`), and batch AI/Whisper experiments when local MacBook RAM/GPU bottlenecks.<br>**Prohibited:** Zero production hosting (ephemeral sessions; Vercel + Neon remains production). **Never** upload confidential factory MoUs, negotiated factory purchase costs, client pricing, or API keys/secrets (public or anonymized data only). |
| **`ytb-research` Agent Skill** | Hub: `ArielMC-Enterprise-Hub/.agents/skills/ytb-research/` (symlinked into `arielmc-website`, `arielmc-catalog`, `ArielMC-ERP`, `Ariel-SaaS`; synced to `~/.gemini/config/skills/ytb-research/`) | Visual & content breakdown for YouTube, Shorts, Instagram/TikTok/Facebook Reels (`SKILL.md` + 11 sub-skills). Runs on isolated Python 3.11 `.venv` (`faster-whisper`, `yt-dlp`, `google-api-python-client`, `numpy`) + Homebrew `ffmpeg`, with Playwright/browser workflow for login-gated Facebook Reels. Optional `YOUTUBE_API_KEY` stored only in `tools/.env` (never committed). |
