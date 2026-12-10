// Plot Check: verification steps for buying a plot in Karnataka.
// Rules and links come from the sources in SOURCES. Anything marked verify:true
// is a reported rule or a link that could not be opened from where this was built:
// confirm it on the official site or with your advocate.

const LINKS = {
  kaveri:   { label: "Kaveri 2.0 (registration, EC, certified copy, guidance value)", url: "https://kaveri.karnataka.gov.in/landing-page" },
  kaveriEstamp: { label: "Kaveri: verify e-stamp", url: "https://kaveri.karnataka.gov.in/verify-E-Stamp" },
  kaveriOld: { label: "Kaveri Online Services", url: "https://kaverionline.karnataka.gov.in/" },
  bhoomi:   { label: "Bhoomi land records (RTC / pahani, MR, mutation status)", url: "https://landrecords.karnataka.gov.in/" },
  rtcView:  { label: "Bhoomi: view RTC, including past years", url: "https://landrecords.karnataka.gov.in/Service37/RTC.aspx" },
  mutStatus:{ label: "Bhoomi: mutation status", url: "https://landrecords.karnataka.gov.in/Service12/MutationStatus.aspx" },
  rdgis:    { label: "RD GIS map (owners, RTC, mutations, revenue court cases, conversion, survey sketches)", url: "https://rdgis.karnataka.gov.in/" },
  ecSearch: { label: "Kaveri: EC search (by survey or property number)", url: "https://kaveri.karnataka.gov.in/ec-search-citizen" },
  recordRoom:{ label: "i-RTC and Record Room documents (Bhu Suraksha scans)", url: "https://rtc.karnataka.gov.in/Service78/" },
  mojini:   { label: "Bhoomojini (survey sketch, 11E, hissa)", url: "https://bhoomojini.karnataka.gov.in/" },
  dishaank: { label: "Dishaank app (survey number on the map)", url: "https://play.google.com/store/apps/details?id=com.ksrsac.sslr" },
  eaasthiBlr: { label: "Bengaluru e-Khata (GBA e-Aasthi)", url: "https://bbmpeaasthi.karnataka.gov.in/" },
  btoa:     { label: "Bengaluru B-Khata to A-Khata", url: "https://bbmp.karnataka.gov.in/BtoAKhata/" },
  eswathu:  { label: "e-Swathu (Gram Panchayat khata, Form 9 / 11A)", url: "https://eswathu.karnataka.gov.in/" },
  eaasthi:  { label: "e-Aasthi (city and town khata outside Bengaluru)", url: "https://eaasthi.karnataka.gov.in/", verify: true },
  rera:     { label: "Karnataka RERA (registered projects)", url: "https://rera.karnataka.gov.in/" },
  ecourts:  { label: "eCourts case status (search by party name)", url: "https://services.ecourts.gov.in/" },
  cersai:   { label: "CERSAI (registered mortgages on a property)", url: "https://www.cersai.org.in/" },
  sakala:   { label: "Khata transfer via Sakala, Kalaburagi (guide)", url: "https://www.ezylegal.in/blogs/online-khata-transfer-using-the-sakala-portal-in-kalaburagi", guide: true },
  pg:       { label: "Grievance portal (CPGRAMS)", url: "https://pgportal.gov.in/" }
};

// where: which places the step applies to. all | blr | klb | gp
// kind:  which purchase types. all | layout | resale | agri
const AREAS = [
  { id: "blr", name: "Bengaluru", sub: "GBA / BDA / BMRDA area" },
  { id: "klb", name: "Kalaburagi city", sub: "Mahanagara Palike / UDA area" },
  { id: "gp",  name: "Village or panchayat", sub: "Gram Panchayat layout" }
];
const KINDS = [
  { id: "layout", name: "Site in a new layout", sub: "Buying from the layout developer" },
  { id: "resale", name: "Resale site", sub: "Buying from an individual owner" },
  { id: "agri",   name: "Farm land", sub: "Agricultural land, not converted" }
];

const STAGES = [
{
  id: "seller", title: "Seller and owners", icon: "👤",
  why: "The right people must sign. Most fraud starts with the wrong seller or a missing co-owner.",
  items: [
    { id: "id", t: "Seller's identity matches the records",
      how: "See original PAN and Aadhaar. The name, father's name and address must match the title deed, the RTC and the khata. Small spelling differences need an affidavit or explanation." },
    { id: "coowners", t: "Every owner and heir is signing",
      how: "List everyone on the RTC, khata and earlier deeds. If land came by inheritance, match the family tree (genealogy) and legal-heir certificate to the people signing. Every heir who has a share must sign or give a registered release." },
    { id: "spouse", t: "Spouse consent or sole-owner declaration",
      how: "Ask your advocate whether the seller's spouse should sign as a consenting witness, especially for family or ancestral property." },
    { id: "poa", t: "Power of attorney checked (if someone signs for the owner)",
      how: "A POA must be registered and still valid. Confirm the owner is alive and has not cancelled it. Speak to the owner directly. Avoid deals where a GPA holder is the only contact." },
    { id: "company", t: "Developer company papers (layouts)", kind: ["layout"],
      how: "For a company or firm seller: board resolution or partnership authority for the signatory, and the company's PAN. Check the developer's other layouts and complaints." }
  ]
},
{
  id: "title", title: "Title chain", icon: "📜",
  why: "Shows how the seller got the land and that every earlier transfer was proper.",
  items: [
    { id: "deeds", t: "All earlier deeds collected (ideally 30 years or more)",
      how: "Sale deeds, partition deeds, gift deeds, release deeds, wills with probate if any. Advocates commonly trace about 30 years. Ask for originals and keep copies.", verify: true },
    { id: "cc", t: "Certified copies match the seller's copies",
      how: "Get certified copies of key deeds from the Sub-Registrar through Kaveri ('Certified Copy'). Compare them line by line with what the seller gave you.", link: "kaveri" },
    { id: "gaps", t: "No gaps between owners",
      how: "Draw the chain: owner A to B to C to seller. Each step needs a registered document and a matching mutation in the RTC or khata." },
    { id: "survey", t: "Survey number and extent agree everywhere",
      how: "Survey number, hissa, extent and boundaries should match across deeds, RTC, survey sketch and khata. Ask for a written explanation for any mismatch." },
    { id: "advocate", t: "Advocate's title opinion in writing",
      how: "Have a local property advocate give a written legal scrutiny report. Banks do this before a home loan, which is a useful second check." }
  ]
},
{
  id: "land", title: "Land records (RTC and survey)", icon: "🗺️",
  why: "The RTC (pahani) and survey sketch are the revenue department's record of who holds the land and its extent.",
  items: [
    { id: "rtc", t: "RTC shows the seller as owner",
      how: "On Bhoomi's RTC page choose district, taluk, hobli, village, survey and hissa. Check owner name, extent, and the liabilities column for loans or remarks. Also open the RTCs of past years to see who held it before.", link: "rtcView" },
    { id: "mr", t: "Mutation register (MR) entries explain each change",
      how: "Open the MR for each mutation number on the RTC. Every change of owner should cite a registered deed, inheritance or court order." },
    { id: "pending", t: "No pending mutation or dispute on the survey number",
      how: "Check mutation status on Bhoomi. A pending mutation or an 'objection' remark means someone else may be claiming it.", link: "mutStatus" },
    { id: "rdgis", t: "RD GIS map: owners, mutations and records in one place",
      how: "On RD GIS, search the village and click the survey number. The panels show owners, RTC, mutation records, revenue court cases, land conversion details and survey documents. Save each as PDF for your file.", link: "rdgis" },
    { id: "recordroom", t: "Old scanned records from the record room",
      how: "The Bhu Suraksha 'Record Room Document' service on the i-RTC site gives scanned old revenue records (needs login with eKYC). Useful when the chain goes back before computerisation.", link: "recordRoom" },
    { id: "sketch", t: "Survey sketch, hissa and 11E checked",
      how: "Collect Akarband, Form 10, podi tippani, gat plot and hissa atlas (RD GIS 'survey documents' or Bhoomojini). For a split survey number, the hissa extents should add up to the parent survey number.", link: "rdgis" },
    { id: "map", t: "Survey number is really where the plot is",
      how: "Use the Dishaank app to see the survey number on the map at the site. Make sure the plot you were shown is inside it.", link: "dishaank" },
    { id: "landuse", t: "RTC land type and crop make sense", kind: ["agri"],
      how: "For farm land, the RTC should show agricultural land and its cultivator. Ask your advocate whether you are eligible to buy agricultural land under current Karnataka law before paying anything.", verify: true }
  ]
},
{
  id: "approvals", title: "Conversion and layout approval", icon: "🏛️",
  why: "A plot is a legal building site only if the land was converted from farm use and the layout was approved by the right authority.",
  items: [
    { id: "conv", t: "Land conversion order (DC order) for residential use",
      how: "Get the Deputy Commissioner's conversion order and check survey number, extent and use (residential). The RTC should show a mutation for the conversion.", kind: ["layout", "resale"] },
    { id: "convcheck", t: "Conversion shows in the records", kind: ["layout", "resale"],
      how: "Open 'Land conversion details' for the survey number on RD GIS, and check the RTC shows a conversion mutation. Match the order number and date to the DC order.", link: "rdgis" },
    { id: "layout", t: "Layout plan approved by the right authority", kind: ["layout", "resale"],
      how: "Bengaluru: BDA, BMRDA or the local planning authority for that area. Kalaburagi: Urban Development Authority. Ask for the approval order number and the approved layout drawing, and confirm it with the authority's office." },
    { id: "release", t: "This plot is in the released list", kind: ["layout", "resale"],
      how: "Authorities often release sites in stages after roads and drains are built. Your plot number must be in the release order, not just on the plan." },
    { id: "relinq", t: "Roads, parks and civic areas handed over", kind: ["layout"],
      how: "The developer should have relinquished roads, park and civic-amenity land to the authority by registered deed. Ask for the deed numbers." },
    { id: "zone", t: "Zoning is residential in the master plan",
      how: "Check the master plan (CDP / RMP) zoning with the planning authority. Avoid land marked for roads, green belt, industry or public use." },
    { id: "acq", t: "No government acquisition notice",
      how: "Ask the planning authority and taluk office whether the survey number is notified for acquisition (for example BDA, KIADB or a highway). Your advocate can check the gazette." },
    { id: "buffer", t: "Not on a lake, nala or stormwater drain buffer",
      how: "Look at the layout and revenue maps for lakes, nalas and drains. Building near them can be restricted. Ask the planning authority what buffer applies." },
    { id: "agriwarn", t: "You know the land is NOT a building site yet", kind: ["agri"],
      how: "Farm land needs conversion and approvals before you can build. Budget time and cost, and get advice on whether conversion is possible for this survey number." }
  ]
},
{
  id: "khata", title: "Khata and property tax", icon: "🧾",
  why: "The khata is the local body's tax record. It should be in the seller's name now and move to yours after you buy.",
  items: [
    { id: "ekhata", t: "e-Khata in the seller's name (Bengaluru)", where: ["blr"],
      how: "Search by ePID on GBA e-Aasthi. Confirm it is a final e-Khata, not a draft, and that owner, area and address match the deed.", link: "eaasthiBlr" },
    { id: "ab", t: "A-Khata, not B-Khata (Bengaluru)", where: ["blr"],
      how: "A B-Khata means the property was recorded for tax but is not fully compliant. Paying tax on it does not make it legal. The B-to-A conversion portal exists, but not every property qualifies.", link: "btoa" },
    { id: "swathu", t: "e-Swathu Form 9 / 11A in the seller's name (village)", where: ["gp"],
      how: "On e-Swathu choose 'Search Your Property', enter the Property ID and captcha. Read owner details and the mutation tab. Download Form 9 or 11A and verify its QR code.", link: "eswathu" },
    { id: "aasthi", t: "City khata in the seller's name (Kalaburagi city)", where: ["klb"],
      how: "Ask the Mahanagara Palike for the khata extract and check it online on e-Aasthi if available. Owner, area and property number must match the deed.", link: "eaasthi" },
    { id: "pid", t: "Property ID, site number and area agree",
      how: "PID / ePID, site number, dimensions and boundaries on the khata should match the deed and the approved layout." },
    { id: "tax", t: "Property tax paid up to date",
      how: "See the latest tax receipts. Ask the seller to clear all dues before registration and get a no-dues letter if the office gives one." }
  ]
},
{
  id: "ec", title: "Encumbrance and loans", icon: "🔒",
  why: "An encumbrance certificate (EC) lists registered sales, mortgages and agreements. A loan on the land can follow it to you.",
  items: [
    { id: "ec", t: "Encumbrance certificate for the longest period you can get",
      how: "On Kaveri EC search, pick district, taluk, hobli and village, choose agricultural or non-agricultural, and enter survey and hissa (and the property number for a site). Ask for the longest period you can. The online EC covers only the computerised years; for older years ask the Sub-Registrar for a manual EC. Note: EC search by name has had limited hours (7 PM to 8 AM).", link: "ecSearch", verify: true },
    { id: "ecmatch", t: "EC entries match the title chain",
      how: "Every deed in your chain should appear. If a deed is missing from the EC, ask your advocate to search by document number at the Sub-Registrar and get it explained in writing." },
    { id: "nosale", t: "No other sale or sale agreement for this plot",
      how: "Look for agreements of sale, GPAs or sales of the same site number to someone else. In a layout, check the EC for your site number specifically." },
    { id: "cersai", t: "No bank mortgage (CERSAI search)",
      how: "A CERSAI search shows mortgages registered by banks and lenders. If there is a loan, the bank must give a closure letter and release the original deeds before you pay.", link: "cersai" },
    { id: "originals", t: "Original deeds are with the seller, not a bank",
      how: "If the seller only has photocopies, ask why. Originals held by a bank usually mean a loan." }
  ]
},
{
  id: "legal", title: "Court cases and objections", icon: "⚖️",
  why: "A pending case can freeze the property for years.",
  items: [
    { id: "revcourt", t: "No revenue court case on the survey number",
      how: "On RD GIS, open 'Revenue court cases' for the survey and hissa. It should show 0. Revenue cases (AC, DC, Tahsildar courts) do not appear on eCourts.", link: "rdgis" },
    { id: "ecourts", t: "eCourts search on seller and earlier owners",
      how: "Search case status by party name in the district and taluk courts for the seller and the last few owners.", link: "ecourts" },
    { id: "notice", t: "Public notice in newspapers (optional, common practice)",
      how: "Your advocate can publish a notice in one English and one Kannada paper inviting objections, and wait about 7 to 15 days. It is a practice, not a legal requirement.", verify: true },
    { id: "neighbours", t: "Asked neighbours and local office",
      how: "Ask neighbours, the panchayat or ward office, and plot owners in the layout about disputes, encroachments or claims." },
    { id: "caveat", t: "No caveat or attachment at the Sub-Registrar",
      how: "Ask your advocate to check for court attachments, caveats or objections lodged with the Sub-Registrar." }
  ]
},
{
  id: "rera", title: "RERA (developer layouts)", icon: "🏗️",
  why: "Plotted developments by a promoter can need RERA registration. Registration gives you a complaint route.",
  items: [
    { id: "rera", t: "Project searched on Karnataka RERA", kind: ["layout"],
      how: "Search registered projects by name, promoter or district. Open the project and read the approvals, dates and complaints.", link: "rera" },
    { id: "exempt", t: "If not registered: is it exempt?", kind: ["layout"],
      how: "The RERA Act, section 3(2)(a), exempts projects where the land is 500 sq m or less or there are eight units or fewer. Ask the developer for the reason in writing and confirm with your advocate.", verify: true },
    { id: "reraterms", t: "Promised roads, drains, water and power are real", kind: ["layout"],
      how: "Compare what the brochure promises with what exists on site and what the layout approval requires." }
  ]
},
{
  id: "site", title: "Site visit and survey", icon: "📐",
  why: "Paper can be perfect and the ground still wrong.",
  items: [
    { id: "visit", t: "Visited the plot in person (once in the rains, if you can)",
      how: "Check access road, drainage, flooding, slope, and what is next to it." },
    { id: "measure", t: "Licensed surveyor measured the plot",
      how: "Have a surveyor mark corners against the approved layout and the deed. Check all four sides, not just the area." },
    { id: "bounds", t: "Boundaries match the deed schedule",
      how: "North, south, east, west in the deed should match what is on the ground: neighbouring site numbers, roads, survey numbers." },
    { id: "road", t: "Road in front is a public road in the layout plan",
      how: "Confirm the road width and that it is a layout road handed to the authority, not private land." },
    { id: "hazard", t: "No high-tension line, nala or encroachment problem",
      how: "Look for power lines over or near the plot, nalas, drains, temples or structures on the site, and fences that cross the boundary." },
    { id: "utility", t: "Electricity and water connections are possible",
      how: "Ask the local electricity company (BESCOM in Bengaluru, GESCOM in Kalaburagi) and the water supplier what is needed." }
  ]
},
{
  id: "money", title: "Price, costs and payment", icon: "₹",
  why: "Pay a fair price, pay it traceably, and know the total cost before you commit.",
  items: [
    { id: "gv", t: "Guidance value checked on Kaveri",
      how: "Use Kaveri 'know your property valuation'. Stamp duty is charged on the higher of the guidance value and the sale price.", link: "kaveri" },
    { id: "comps", t: "Price compared with recent sales nearby",
      how: "EC entries for other plots in the same layout show recent prices. Compare price per sq m or sq ft." },
    { id: "duty", t: "Stamp duty and fees worked out",
      how: "Use the cost calculator in this app with rates from the Kaveri calculator. Add advocate, surveyor and other costs.", link: "kaveri" },
    { id: "agreement", t: "Sale agreement with a refund clause",
      how: "Before a big advance, sign an agreement of sale that says what the seller must deliver and when, and that the advance is refunded if title fails." },
    { id: "bank", t: "All payments by bank transfer or cheque, with receipts",
      how: "Avoid cash. Income-tax rules bar receiving ₹2 lakh or more in cash in one deal (section 269ST). Keep UTRs and receipts and quote them in the deed.", verify: true },
    { id: "tds", t: "TDS deducted if price is ₹50 lakh or more",
      how: "The buyer deducts 1% TDS and files the challan-cum-statement (historically section 194-IA, Form 26QB). Confirm the current section and form with a tax adviser.", verify: true }
  ]
},
{
  id: "deed", title: "Sale deed and registration", icon: "✍️",
  why: "The registered deed is your title. Get it right before you sign.",
  items: [
    { id: "draft", t: "Advocate reviewed the draft sale deed",
      how: "Check names, survey and site number, measurements on all four sides, boundaries, price, payment details with UTRs, and references to the conversion order and layout approval." },
    { id: "clauses", t: "Seller's promises are in writing",
      how: "Indemnity for title defects, clearing of dues, and a duty to sign khata-transfer papers within a fixed time." },
    { id: "slot", t: "Kaveri 2.0 appointment booked",
      how: "Enter the deed details on Kaveri, pay duty and fees online, and book the Sub-Registrar slot. Note the office it assigns.", link: "kaveri" },
    { id: "estamp", t: "e-stamp verified",
      how: "Verify the e-stamp certificate number on Kaveri before registration.", link: "kaveriEstamp" },
    { id: "day", t: "Registration day: both parties, two witnesses, IDs",
      how: "Seller, buyer and two witnesses attend with original ID. Photos and thumb impressions are taken. Collect the registered deed and receipts." }
  ]
},
{
  id: "after", title: "After you buy", icon: "🏠",
  why: "Until the khata and records show your name, the purchase is not finished.",
  items: [
    { id: "mutblr", t: "Khata mutation to your name (Bengaluru)", where: ["blr"],
      how: "Apply for final e-Khata with mutation on GBA e-Aasthi. It is linked with Kaveri.", link: "eaasthiBlr" },
    { id: "mutgp", t: "Khata transfer at the Gram Panchayat (village)", where: ["gp"],
      how: "Apply at the Gram Panchayat with the registered deed. Track it on e-Swathu until your name shows as owner.", link: "eswathu" },
    { id: "mutklb", t: "Khata transfer at the city corporation (Kalaburagi city)", where: ["klb"],
      how: "Apply at the Mahanagara Palike or through Sakala. Keep the acknowledgement number and follow up.", link: "sakala" },
    { id: "rtcafter", t: "RTC or record updated (if land records still show the old owner)",
      how: "Check Bhoomi after a few weeks for agricultural or unconverted land.", kind: ["agri"], link: "mutStatus" },
    { id: "taxafter", t: "Property tax paid in your name",
      how: "Pay the next tax in your name once the khata moves." },
    { id: "ecafter", t: "Fresh EC showing you as owner",
      how: "A few months later, take an EC that shows your registered deed.", link: "kaveri" },
    { id: "file", t: "One complete file kept safely",
      how: "Originals of all deeds, approvals, conversion order, EC, khata, tax receipts, payment proofs. Scan a copy to cloud storage." },
    { id: "plan", t: "Building plan sanction before you build",
      how: "Get plan approval from the local authority before any construction." }
  ]
}
];

const RED_FLAGS = [
  "Seller wants cash, or a large advance before showing documents",
  "Only photocopies, or originals 'with a relative' or a bank",
  "Name or survey number mismatch the seller can't explain",
  "Pending mutation, objection or court case on the survey number",
  "B-Khata or no khata, sold as 'A-Khata soon'",
  "Layout approved 'in process' or your plot not in the released list",
  "Agricultural land sold as a site, with no conversion order",
  "GPA-only sale, or the actual owner can't be met",
  "Price far below nearby sales or guidance value",
  "Plot near a lake, nala, drain or under a power line"
];

const SOURCES = [
  ["Kaveri 2.0 portal, services and fee change (housing.com)", "https://housing.com/news/kaveri-online-services"],
  ["Bhoomi RTC, Mojini and Dishaank (Sobha guide)", "https://www.sobha.com/blog/bhoomi-rtc-pahani-karnataka-land-records-online/"],
  ["A-Khata, B-Khata and e-Khata in Bengaluru (Sobha, Aug 2026)", "https://www.sobha.com/blog/a-khata-vs-b-khata-vs-e-khata-bangalore/"],
  ["GBA e-Aasthi 2.0 launch, Sept 2026 (GKToday)", "https://www.gktoday.in/greater-bengaluru-authority-launches-e-aasthi-2-0/"],
  ["Bhoo Guarantee scheme and B-to-A conversion (Brigade)", "https://www.brigadegroup.com/blog/residential/bhoo-guarantee-scheme-karnataka"],
  ["How to search Karnataka RERA (Ujjivan)", "https://www.ujjivansfb.bank.in/banking-blogs/home-loan/how-to-check-rera-registration-number-in-karnataka-online"],
  ["How to check a property for disputes (housing.com)", "https://housing.com/news/how-to-check-if-a-property-is-disputed-or-litigated/"],
  ["Khata transfer via Sakala in Kalaburagi (EzyLegal)", "https://www.ezylegal.in/blogs/online-khata-transfer-using-the-sakala-portal-in-kalaburagi"]
];

// Reported Karnataka rates (housing.com, notification of 29 Aug 2025, effective 31 Aug 2025).
// Prefilled only as a starting point: always confirm on the Kaveri fee calculator.
const RATES_NOTE = "Prefilled with rates reported from 31 Aug 2025: stamp duty 5%, registration 2%, cess 10% of stamp duty. Not verified on the official site. Check the Kaveri calculator before you pay.";
const DEFAULT_RATES = { duty: 5, reg: 2, cessPctOfDuty: 10 };

// ---------- Glossary: plain-English meanings (general information, not legal advice) ----------
const GLOSS = [
  { t: "RTC / Pahani", a: ["rtc", "pahani", "phanai", "pahini", "record of rights", "records of rights", "ಪಹಣಿ", "utara", "7/12"], d: "The Record of Rights, Tenancy and Crops for a survey number. It shows the owner's name, the extent of land, the type of land and any loans or rights noted on it. In Karnataka it comes from Bhoomi.", w: "The seller's name and extent on the latest RTC should match the sale deed. Notes in columns 9, 10 and 11 can show loans, tenants or court orders.", l: "rtcView" },
  { t: "Mutation (MR)", a: ["mutation", "mr", "mutation register", "khata transfer", "ಮ್ಯುಟೇಶನ್", "hakku", "ಹಕ್ಕು ಬದಲಾವಣೆ"], d: "The entry that changes the owner's name in the revenue records (RTC) or the khata after a sale, gift, partition or inheritance. Each mutation has a number (MR number).", w: "Every change of owner in the title chain should have a matching mutation. A sale with no mutation means the records still show the old owner.", l: "mutStatus" },
  { t: "EC (Encumbrance Certificate)", a: ["ec", "encumbrance", "encumbrance certificate", "form 15", "form 16", "nil ec", "ಋಣಭಾರ"], d: "A certificate from the Sub-Registrar listing every registered document on a property for a period: sales, mortgages, gifts, agreements. Form 15 lists the entries; Form 16 says there are none for that period.", w: "Take it for as long a period as possible (advocates often ask for about 30 years) and a fresh one just before registration. Every sale deed in the title chain should appear in it.", l: "ecSearch" },
  { t: "Encumbrance", a: ["encumbrance", "charge", "lien", "liability"], d: "Any claim or burden on the property, such as a bank loan (mortgage), a lease, an agreement to sell to someone else, or a court attachment.", w: "You want the property free of encumbrances before you pay. Loans must be closed and released in writing." },
  { t: "Khata", a: ["khata", "katha", "a khata", "b khata", "a-khata", "b-khata", "e-khata", "ekhata", "e khata", "ಖಾತಾ"], d: "The municipal record that the property is assessed for property tax in the owner's name. In Bengaluru there are A-Khata (fully legal properties) and B-Khata (properties with some irregularity) and the newer e-Khata.", w: "Khata is not proof of title by itself, but you need it to pay tax, get building plans and loans. Check the khata is in the seller's name and matches the site.", l: "eaasthi" },
  { t: "e-Swathu (Form 9 / 11A / 11B)", a: ["e-swathu", "eswathu", "e swathu", "form 9", "form 11a", "form 11b", "11a", "11b", "ಇ-ಸ್ವತ್ತು"], d: "The online property record for properties under a Gram Panchayat (village) in Karnataka. Form 9 is for land and houses in village limits, Form 11A for approved layout sites and buildings, Form 11B for others.", w: "For a village layout site, ask for the e-Swathu form and check the owner, site number and measurements match the deed.", l: "eswathu" },
  { t: "e-Aasthi", a: ["e-aasthi", "eaasthi", "aasthi", "ಇ-ಆಸ್ತಿ"], d: "The online property record system used by city corporations and municipalities in Karnataka outside Bengaluru, such as Kalaburagi.", w: "Use it to check the khata of a site in a city or town." },
  { t: "Sale deed", a: ["sale deed", "deed", "kraya patra", "ಕ್ರಯ ಪತ್ರ", "conveyance", "title deed"], d: "The registered document by which the seller (vendor) transfers ownership to the buyer (purchaser). It names both parties, the price, how it was paid and a schedule describing the property with its boundaries.", w: "Read it before paying: names, survey and site number, measurements, boundaries, and clauses about loans, indemnity and khata transfer." },
  { t: "Mother deed / Link documents", a: ["mother deed", "link document", "link documents", "parent deed", "previous deed", "earlier deeds"], d: "The earlier deeds that show how the property came to the seller, going back through each owner.", w: "Together they form the title chain. Missing links are a red flag." },
  { t: "Title chain", a: ["title chain", "chain of title", "title", "flow of title"], d: "The unbroken sequence of owners from the original owner to the seller, each linked by a registered document or an inheritance.", w: "Any gap, unregistered step or missing heir can lead to someone else claiming the property later." },
  { t: "Land conversion (DC conversion)", a: ["conversion", "dc conversion", "land conversion", "na", "non agricultural", "non-agricultural", "95", "ಭೂ ಪರಿವರ್ತನೆ"], d: "Permission from the Deputy Commissioner to use agricultural land for non-agricultural purposes, such as a residential layout.", w: "A residential site on land that was never converted can't be legally built on or easily get a khata. Check the conversion order covers your survey number.", l: "rdgis" },
  { t: "Layout approval", a: ["layout approval", "layout plan", "approved layout", "bda", "bmrda", "kuda", "uda", "planning authority", "ವಿನ್ಯಾಸ"], d: "Approval of the layout plan by the planning authority (for example BDA or BMRDA for Bengaluru, the urban development authority for Kalaburagi). It fixes the sites, roads, parks and civic amenity areas.", w: "Check your site number and size match the approved plan." },
  { t: "Site release order", a: ["release order", "site release", "release of sites"], d: "The order by which the authority releases sites in a layout for sale, often in phases after the developer finishes works or gives a guarantee.", w: "A site that hasn't been released shouldn't be sold yet." },
  { t: "Relinquishment deed", a: ["relinquishment", "relinquish", "civic amenity", "ca site", "park and road"], d: "A deed by which the developer hands over roads, parks and civic amenity areas of a layout to the local authority.", w: "It's usually required before sites are released. Make sure your site isn't on land meant for a road or park." },
  { t: "Survey number / Hissa", a: ["survey number", "survey no", "sy no", "sy. no", "hissa", "hissa number", "ಸರ್ವೆ", "ಹಿಸ್ಸಾ"], d: "The government number for a piece of land. When land is divided, each part gets a hissa (sub-division) number, like 88/2 or 192/*/4.", w: "The survey number should be the same across the RTC, conversion order, layout plan and deed. A different number needs a written explanation." },
  { t: "Akarband", a: ["akarband", "aakarband", "ಆಕಾರಬಂದ್"], d: "The survey record giving the official area of each survey number and hissa.", w: "The total area sold out of a survey number shouldn't exceed the Akarband area.", l: "recordRoom" },
  { t: "Tippan / Podi / 11E sketch", a: ["tippan", "tippani", "podi", "phodi", "11e", "11 e", "sketch", "survey sketch", "hissa atlas", "ಟಿಪ್ಪಣಿ", "ಪೋಡಿ"], d: "Survey sketches. Tippan is the original measurement record; podi is the sub-division of a survey number; an 11E sketch is a survey sketch made for a sale or division of land.", w: "They show the exact shape and position of the land. Ask for them when the survey number has been split." },
  { t: "Form 10", a: ["form 10", "form10"], d: "A survey document confirming the sub-division (hissa) of a survey number has been done and recorded.", w: "Useful when the land has been divided among owners." },
  { t: "Bhoomi", a: ["bhoomi", "landrecords", "land records"], d: "Karnataka's online land records system. You can see the RTC and mutation status for a survey number.", l: "rtcView" },
  { t: "Kaveri", a: ["kaveri", "kaveri online", "igr"], d: "The Karnataka registration department's online system. Used for EC search, guidance value, and booking registration.", l: "ecSearch" },
  { t: "Dishaank", a: ["dishaank", "dishank"], l: "dishaank", d: "A Karnataka government app that shows survey number boundaries on a map using your phone's location.", w: "Stand on the plot and check the survey number matches the papers." },
  { t: "RERA", a: ["rera", "k-rera", "real estate regulatory"], d: "The Real Estate Regulatory Authority. Layouts above certain sizes must be registered with RERA before sites are sold.", w: "For a new layout from a developer, check the RERA registration and its details on the RERA website.", l: "rera" },
  { t: "Guidance value", a: ["guidance value", "guideline value", "market value", "govt value"], d: "The minimum value set by the government for an area, on which stamp duty is charged.", w: "If the deed price is below guidance value, duty is still charged on guidance value.", l: "kaveri" },
  { t: "Stamp duty and registration fee", a: ["stamp duty", "registration fee", "registration charges", "cess", "duty"], d: "Taxes paid to register the sale deed, worked out on the higher of the price and the guidance value. Rates change: check them on Kaveri when you register.", w: "The Costs tab estimates them using the rates you confirm." },
  { t: "TDS on property (194-IA)", a: ["tds", "194ia", "194-ia", "26qb", "form 26qb"], d: "When the price is ₹50 lakh or more, the buyer must deduct 1% income tax from the payment and deposit it using Form 26QB.", w: "Missing this can lead to interest and penalty for the buyer." },
  { t: "Sub-Registrar", a: ["sub registrar", "sub-registrar", "sro", "registrar office"], d: "The government office where property documents are registered and ECs are issued." },
  { t: "Agreement to sell", a: ["agreement to sell", "sale agreement", "agreement", "token", "advance"], d: "A written promise to sell at a fixed price by a fixed date, usually with an advance. Ownership doesn't pass until the sale deed is registered.", w: "Pay only a small advance until your advocate has checked the title, and register or at least stamp the agreement." },
  { t: "Power of attorney (GPA / SPA)", a: ["power of attorney", "gpa", "spa", "poa", "attorney"], d: "A document letting someone act for the owner. A GPA sale alone doesn't transfer ownership.", w: "If someone sells as attorney, check the original power of attorney, that it's registered, and that the owner is alive and hasn't cancelled it." },
  { t: "Legal heirs / Family tree", a: ["legal heir", "heir", "heirs", "family tree", "succession", "vamshavruksha", "ವಂಶವೃಕ್ಷ"], d: "When an owner dies, their heirs inherit. A family tree and legal-heir or succession certificate show who they are.", w: "All heirs must sign or release their share. A missing heir can claim later." },
  { t: "Release deed / Gift deed / Partition deed", a: ["release deed", "gift deed", "daana patra", "danapatra", "partition", "vibhaga", "ದಾನ ಪತ್ರ", "ಹಕ್ಕು ಬಿಡುಗಡೆ"], d: "Other registered ways property changes hands: giving up a share (release), giving without payment (gift), or dividing among family (partition).", w: "Each one is a link in the title chain and should appear in the EC and have a mutation." },
  { t: "PTCL land", a: ["ptcl", "sc st land", "granted land", "darkhast", "inam", "inam land"], d: "Land granted by the government to certain people (for example under the Karnataka SC/ST PTCL Act), or inam lands, can carry restrictions on sale.", w: "Selling such land usually needs government permission. Ask your advocate if the RTC or old records mention a grant." },
  { t: "Kharab land", a: ["kharab", "pot kharab", "b kharab", "a kharab"], d: "Parts of a survey number that can't be cultivated (A-kharab) or are reserved for public use such as roads or streams (B-kharab).", w: "B-kharab land can't be sold as private property." },
  { t: "Property ID (PID / ePID)", a: ["pid", "epid", "property id", "property number"], d: "A unique number given to a property in the municipal or e-Swathu records.", w: "Use it to look up the khata and tax online." },
  { t: "Mortgage", a: ["mortgage", "loan", "bank loan", "hypothecation"], d: "Using property as security for a loan. It usually appears in the EC and sometimes in the RTC.", w: "Make sure any loan is closed: get the loan closure letter and the registered release." },
  { t: "Court case / Lis pendens", a: ["court case", "case", "litigation", "lis pendens", "dispute", "ecourts"], d: "A pending case about the property. A buyer who buys during a case is bound by its result.", w: "Search eCourts by owner name and check the revenue court records.", l: "ecourts" },
  { t: "Indemnity clause", a: ["indemnity", "indemnify"], d: "A promise in the deed that the seller will compensate you if the title turns out to be defective.", w: "Ask for it in the draft deed." },
  { t: "Revenue site", a: ["revenue site", "revenue layout", "unapproved layout"], d: "A site in a layout made on agricultural land without conversion or layout approval.", w: "High risk: may not get a proper khata, building plan or loan." },
  { t: "CERSAI", a: ["cersai"], d: "The central registry where banks record loans secured on property.", w: "A search can show loans that might not be in the EC.", l: "cersai" },
  { t: "Boundaries (Chakbandi)", a: ["boundary", "boundaries", "chakbandi", "ಚಕ್ಕುಬಂದಿ", "east west north south", "schedule"], d: "The four sides of the property as described in the deed schedule: what lies to the east, west, north and south.", w: "Walk the site and check each boundary matches the deed." }
];

// ---------- Search tools property lawyers use (beyond the core land-record portals) ----------
// q(p) builds a pre-filled search where the site supports it. paid: true = paid service.
const PRO = [
  { n: "Indian Kanoon (judgments search)", u: "https://indiankanoon.org/", q: (f, a) => f.seller || f.survey ? `https://indiankanoon.org/search/?formInput=${encodeURIComponent([f.seller && `"${f.seller}"`, f.survey && `"${f.survey}"`, f.village].filter(Boolean).join(" "))}` : "", w: "Free. Lawyers search reported High Court and Supreme Court judgments for the owner's name, survey number and village to spot old disputes." },
  { n: "eCourts: case status by party name", u: "https://services.ecourts.gov.in/", w: "Free. Search district courts in Kalaburagi or Bengaluru by each owner's name (current and earlier owners) for pending civil cases." },
  { n: "Karnataka High Court case status", u: "https://karnatakajudiciary.kar.nic.in/", w: "Free. Search by party name for writ petitions and appeals, including cases against the authority about the layout.", v: 1 },
  { n: "CERSAI search", u: "https://www.cersai.org.in/", w: "Small fee. Shows loans registered by banks against the property, even when not in the EC." },
  { n: "MCA company search (developer)", u: "https://www.mca.gov.in/", w: "Free. If a company is the developer or seller: check it's active, who the directors are, and its charges (loans).", v: 1 },
  { n: "IBBI: insolvency of the developer", u: "https://ibbi.gov.in/", w: "Free. Check the developer company isn't under insolvency (CIRP), which can freeze sales.", v: 1 },
  { n: "Karnataka e-Gazette (acquisition notices)", u: "https://erajyapatra.karnataka.gov.in/", w: "Free. Search the village and survey number for land acquisition notifications (BDA, KIADB, highways, ring roads).", v: 1 },
  { n: "Bhuvan (ISRO maps)", u: "https://bhuvan.nrsc.gov.in/", w: "Free. Satellite layers for water bodies and land use; helps spot lakes, nalas and flood-prone land.", v: 1 },
  { n: "Google Earth (historical imagery)", u: "https://earth.google.com/web/", q: (f, a, p) => p.visit && p.visit.lat ? `https://earth.google.com/web/search/${p.visit.lat},${p.visit.lng}` : "", w: "Free. Use the timeline on desktop to see what was on the land in past years (lake, farm, buildings, encroachment)." },
  { n: "Landeed (records and title check service)", u: "https://web.landeed.com/products/karnataka/safe-to-buy", paid: 1, w: "Paid service. Fetches EC, RTC and khata, runs risk lists (PTCL, acquisition, lake buffer), and offers an advocate-signed title report." },
  { n: "LegitQuest LIBIL (litigation check)", u: "https://www.legitquest.com/", paid: 1, w: "Paid service. Litigation search across many courts with name-variation matching, used by lawyers for due diligence." }
];
