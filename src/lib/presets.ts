import { AutomationPipeline, DocTemplatePreset } from '../types/automation';

export const STARTER_PIPELINES: AutomationPipeline[] = [
  {
    id: 'preset_lead_cleaner',
    name: 'Lead List Scrubber & Personalized Outreach',
    category: 'Outreach',
    description:
      'Cleans messy scraped leads, removes duplicate emails, splits full names, generates URL slugs, and drafts custom outreach copy for every row.',
    inputFormat: 'csv',
    outputFormat: 'csv',
    updatedAt: Date.now(),
    sampleInput: `full_name,email,company,website,deal_size,notes
  alice  chen ,alice@northstar.io,Northstar Labs,https://northstar.io,4200,Met at SaaS summit
MARCUS VANCE,marcus@ridgeway.co,Ridgeway Logistics,ridgeway.co,8900,Needs invoice automation
Alice Chen,ALICE@NORTHSTAR.IO,Northstar Labs,https://northstar.io,4200,Duplicate entry
priya nair,priya@kestrel.dev,Kestrel AI,https://kestrel.dev,12500,High priority Q4
,invalid-lead@nowhere.test,Empty Name Co,,0,Drop missing name
daniel ortiz,daniel@civicgrid.org,CivicGrid,civicgrid.org,3100,Follow up Tuesday`,
    steps: [
      { id: 's1', type: 'trim_normalize', label: 'Trim & Normalize Whitespace', enabled: true, config: { collapseSpaces: true } },
      { id: 's2', type: 'filter_rows', label: 'Drop Rows Missing Name', enabled: true, config: { column: 'full_name', operator: 'not_empty', value: '', action: 'keep' } },
      { id: 's3', type: 'format_case', label: 'Title Case Names', enabled: true, config: { column: 'full_name', mode: 'title' } },
      { id: 's4', type: 'format_case', label: 'Lowercase Emails', enabled: true, config: { column: 'email', mode: 'lower' } },
      { id: 's5', type: 'deduplicate', label: 'Deduplicate by Email', enabled: true, config: { column: 'email', ignoreCase: true } },
      { id: 's6', type: 'split_column', label: 'Split Full Name -> First & Last', enabled: true, config: { sourceColumn: 'full_name', delimiter: ' ', firstTarget: 'first_name', secondTarget: 'last_name' } },
      { id: 's7', type: 'compute_formula', label: 'Estimate Annual Value (x12)', enabled: true, config: { targetColumn: 'annual_value', formula: 'deal_size * 12' } },
      { id: 's8', type: 'render_template', label: 'Generate Outreach Message', enabled: true, config: { targetColumn: 'outreach_draft', template: 'Hi {{first_name}}, saw {{company}} ({{website}}) — quick workflow idea to save your ops team 10+ hrs/week.' } },
    ],
  },
  {
    id: 'preset_invoice_ledger',
    name: 'Freelance & Agency Order Totaling + ID Stamp',
    category: 'Finance',
    description:
      'Stamps unique invoice numbers, calculates subtotal, tax, and net payout per order, sorts highest-value clients first, and outputs a clean ledger.',
    inputFormat: 'csv',
    outputFormat: 'csv',
    updatedAt: Date.now(),
    sampleInput: `client,service,hours,rate,discount
Acme Architecture,Automation Audit,14,145,100
Brightleaf Studio,CSV Pipeline Setup,8,125,0
Harbor Retail,Bulk Catalog Script,22,135,250
Solstice Health,PII Redaction Workflow,12,160,0
Crestline Freight,Dispatch Sheet Sync,18,140,150`,
    steps: [
      { id: 's1', type: 'trim_normalize', label: 'Trim Whitespace', enabled: true, config: { collapseSpaces: true } },
      { id: 's2', type: 'stamp_id', label: 'Stamp Invoice IDs', enabled: true, config: { targetColumn: 'invoice_no', prefix: 'INV-2026-' } },
      { id: 's3', type: 'compute_formula', label: 'Calculate Subtotal', enabled: true, config: { targetColumn: 'subtotal', formula: 'hours * rate - discount' } },
      { id: 's4', type: 'compute_formula', label: 'Calculate 8% Tax', enabled: true, config: { targetColumn: 'tax_8pct', formula: 'subtotal * 0.08' } },
      { id: 's5', type: 'compute_formula', label: 'Calculate Grand Total', enabled: true, config: { targetColumn: 'grand_total', formula: 'subtotal + tax_8pct' } },
      { id: 's6', type: 'sort_rows', label: 'Sort by Grand Total (High -> Low)', enabled: true, config: { column: 'grand_total', direction: 'desc', numeric: true } },
    ],
  },
  {
    id: 'preset_pii_shield',
    name: 'Support Ticket & Log PII Privacy Scrubber',
    category: 'Privacy',
    description:
      'Extracts ticket codes, masks emails, credit cards, SSNs, phone numbers, and API keys before sharing logs with contractors or partners.',
    inputFormat: 'csv',
    outputFormat: 'csv',
    updatedAt: Date.now(),
    sampleInput: `ticket_ref,reporter,message
TKT-4012,ops@client.com,User 555-234-8910 failed checkout with card 4111-2222-3333-4444
TKT-4013,billing@acme.org,SSN 123-45-6789 submitted via token sk_live_98a7bc65de43f210
TKT-4014,support@vendor.net,Call back +1 415 890 2231 or email jane.doe@example.com`,
    steps: [
      { id: 's1', type: 'regex_extract', label: 'Extract Ticket Number', enabled: true, config: { sourceColumn: 'ticket_ref', targetColumn: 'ticket_num', pattern: 'TKT-(\\d+)' } },
      { id: 's2', type: 'redact_pii', label: 'Mask All Emails, Phones, Cards, SSNs & Keys', enabled: true, config: { column: '__ALL__', mode: 'all' } },
      { id: 's3', type: 'trim_normalize', label: 'Normalize Spacing', enabled: true, config: { collapseSpaces: true } },
    ],
  },
  {
    id: 'preset_ecommerce_catalog',
    name: 'E-Commerce Catalog Slug & Markup Automator',
    category: 'E-Commerce',
    description:
      'Standardizes messy product titles, auto-generates SEO URL slugs, computes retail margins, and renders store-ready Markdown descriptions.',
    inputFormat: 'csv',
    outputFormat: 'markdown',
    updatedAt: Date.now(),
    sampleInput: `sku,product_name,category,cost,price
SKU-101,  ergonomic mesh desk chair ,Office,110,249
SKU-102,USB-C 10-Port GaN Hub,Accessories,24,69
SKU-103,walnut monitor riser stand,Desk Setup,32,89
SKU-104,mechanical tactile keypad,Accessories,45,119`,
    steps: [
      { id: 's1', type: 'trim_normalize', label: 'Clean Product Strings', enabled: true, config: { collapseSpaces: true } },
      { id: 's2', type: 'format_case', label: 'Title Case Product Names', enabled: true, config: { column: 'product_name', mode: 'title' } },
      { id: 's3', type: 'merge_columns', label: 'Build Handle Seed', enabled: true, config: { targetColumn: 'url_slug', pattern: '{{sku}} {{product_name}}' } },
      { id: 's4', type: 'format_case', label: 'Slugify Handle', enabled: true, config: { column: 'url_slug', mode: 'slug' } },
      { id: 's5', type: 'compute_formula', label: 'Compute Profit Margin ($)', enabled: true, config: { targetColumn: 'profit_usd', formula: 'price - cost' } },
    ],
  },
];

export const DOC_TEMPLATE_PRESETS: DocTemplatePreset[] = [
  {
    id: 'doc_invoice',
    name: 'Client Invoice Pack',
    kind: 'invoice',
    currency: '$',
    taxRate: 8.5,
    subjectTemplate: 'Invoice {{invoice_id}} — {{client_name}}',
    bodyTemplate: `INVOICE {{invoice_id}}
Issue Date: {{issue_date}}
Due Date: {{due_date}}

Billed To:
{{client_name}} ({{client_email}})
{{company}}

Service / Line Item: {{service}}
Quantity / Hours: {{qty}} x {{currency}}{{unit_price}}
Discount: -{{currency}}{{discount}}
Subtotal: {{currency}}{{subtotal}}
Tax ({{tax_rate}}%): {{currency}}{{tax_amount}}
TOTAL DUE: {{currency}}{{total}}

Payment Notes: Please remit within 14 days. Thank you for your business.`,
    sampleCsv: `invoice_id,issue_date,due_date,client_name,client_email,company,service,qty,unit_price,discount
INV-1001,2026-12-08,2026-12-22,Maya Lin,maya@vervecloud.io,VerveCloud Inc,Workflow Automation Sprint,16,140,100
INV-1002,2026-12-08,2026-12-22,Tomasz Kowalski,tomasz@nordicfreight.eu,Nordic Freight,Data Pipeline Migration,24,135,0
INV-1003,2026-12-08,2026-12-22,Elena Rostova,elena@atelierk.co,Atelier K Studio,E-Commerce Catalog Automation,10,120,50`,
  },
  {
    id: 'doc_outreach',
    name: 'Personalized Cold Outreach Pack',
    kind: 'outreach',
    currency: '$',
    taxRate: 0,
    subjectTemplate: 'Quick automation idea for {{company}}',
    bodyTemplate: `Hi {{first_name}},

I noticed {{company}} is scaling {{focus_area}} this quarter. Most teams we work with spend 6–10 hours every week manually cleaning spreadsheets, formatting client deliverables, and chasing repetitive status updates.

I put together a quick 2-step local automation blueprint specifically for {{company}} that cuts that manual work to under 30 seconds—without moving sensitive data to third-party clouds.

Worth sending over the 3-minute walkthrough?

Best,
Alex Rivera`,
    sampleCsv: `first_name,company,email,focus_area
Hannah,PeakOps Logistics,hannah@peakops.io,dispatch & freight billing
David,Loomcraft Retail,david@loomcraft.com,multi-channel SKU feeds
Sofia,Meridian Legal,sofia@meridianlaw.co,client intake & redaction`,
  },
  {
    id: 'doc_contract',
    name: 'Freelance Statement of Work (SOW)',
    kind: 'contract',
    currency: '$',
    taxRate: 0,
    subjectTemplate: 'Statement of Work — {{client_name}} / {{project_title}}',
    bodyTemplate: `STATEMENT OF WORK (SOW)
Reference: {{sow_ref}}
Effective Date: {{start_date}}

Between: Independent Studio ("Provider") and {{client_name}} at {{company}} ("Client").

1. Project Scope: {{project_title}}
Deliverables: {{deliverables}}

2. Schedule & Compensation:
Target Delivery: {{end_date}}
Fixed Project Fee: {{currency}}{{unit_price}} (50% upon kickoff, 50% upon final handoff).

3. Privacy & Ownership:
All source files and automated outputs remain 100% property of {{company}}.`,
    sampleCsv: `sow_ref,start_date,end_date,client_name,company,project_title,deliverables,qty,unit_price,discount
SOW-2026-09,2026-12-10,2026-12-24,Jordan Hayes,Clearwater Dental,Patient Intake Sheet Automation,"Normalized intake CSV + PDF summary pack",1,2400,0
SOW-2026-10,2026-12-12,2026-12-28,Nadia Patel,Orbit Apparel,Seasonal Inventory Merger,"Automated supplier SKU parser & Shopify export",1,3200,0`,
  },
];

export const SAMPLE_SCRUBBER_CSV = `order_id,customer_name,email,phone,city,amount,status
ORD-901,  sarah jenkins ,SARAH.JENKINS@GMAIL.COM,(415) 555-0192,san francisco,249.50,paid
ORD-902,marcus   lee,marcus.lee@outlook.com,415-555-0144,Austin,129.00,paid
ORD-901,Sarah Jenkins,sarah.jenkins@gmail.com,4155550192,San Francisco,249.50,paid
ORD-903,elena vance,elena@vance.studio,212.555.0188,new york,580.00,pending
ORD-904,,missing@invalid.org,,Chicago,0,cancelled
ORD-905,omar farooq,omar@crescent.co,+1 312 555 0175,chicago,415.75,paid
ORD-906,chloe bennett,chloe@northwind.io,646-555-0119,New York,199.99,paid`;

export const SAMPLE_TEXT_PII = `From: billing@ridgeway-ops.com
Date: 2026-12-08
Subject: Urgent Partner Export — Check Before Sharing

Hi Team,
Please verify these accounts before sending the Q4 sheet:
- Primary contact: Jordan Blake (jordan.blake@meridian.co), phone +1 (415) 892-4410
- Backup: Priya Nair <priya.nair@kestrel.dev>, direct 212-555-0194
- Payment trace: Card 4532-8910-4421-7789 | SSN 123-45-6789
- Webhook endpoint: https://hooks.ridgeway-ops.com/v2/ingest?token=sk_live_99aBcD1234EfGh5678
- Server node: 192.168.14.22 and gateway 10.0.4.18
- Invoice totals: $1,450.00, $890.50, and $3,200.00 due by 2026-12-20.

Links to review:
https://docs.ridgeway-ops.com/q4-summary
https://portal.kestrel.dev/exports/batch-88
https://docs.ridgeway-ops.com/q4-summary`;
