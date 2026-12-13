/**
 * BriefReady domain logic. Pure functions only: no network, storage or browser APIs.
 * This module is shared by the API route and Node's built-in test runner.
 */

import { deriveScopeIntegrity } from "./scope-integrity.mjs";
import { deriveBuildReadiness } from "./readiness-radar.mjs";
import { deriveVerificationMatrix } from "./verification-matrix.mjs";

const PRIORITIES = Object.freeze(["High", "Medium", "Low"]);

const CATEGORY_KEYWORDS = [
  { category: "Project objective", patterns: [/\b(?:goal|objective|purpose|for my|for our|for the)\b/i] },
  { category: "Deliverable", patterns: [/\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|landing page|product pages?|service pages?|dashboard|admin panel|admin dashboard|contact form|portfolio|portal|online store|shopify store|catalog(?:ue)?|booking system)\b/i] },
  { category: "Feature", patterns: [/\b(?:search|filter|checkout|payments?|login|sign[ -]?up|authentication|user accounts?|notifications?|booking|appointments?|upload|assignments?|notices?|export|reporting|analytics|tracking|shipping|invoices?|GST|Razorpay|user management|role management|email signup)\b/i] },
  { category: "Design", patterns: [/\b(?:design|modern|professional|premium|simple|user[ -]?friendly|intuitive|responsive|branding|visual)\b/i] },
  { category: "Timeline", patterns: [/\b(?:deadline|launch|launched|deliver|delivery|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)|next month|next week|soon|asap|quickly|within\s+\d+)\b/i] },
  { category: "Responsibility", patterns: [/\b(?:client will|we will provide|i will provide|responsible for|supplied by|provided by|content|assets|images|copywriting)\b/i] },
  { category: "Acceptance", patterns: [/\b(?:acceptance|definition of done|approved|approval|testing criteria|success criteria)\b/i] },
  { category: "Constraint", patterns: [/\b(?:must use|built with|technology|browser|mobile|desktop|performance|security|accessibility|integrate|api)\b/i] }
];

const VAGUE_PATTERNS = [
  { regex: /\bmodern\b/ig, reason: "“Modern” is subjective and does not define a visual direction or measurable design criteria.", decision: "Ask for design references, brand guidance or concrete visual preferences.", category: "Design", priority: "Medium" },
  { regex: /\bprofessional\b/ig, reason: "“Professional” can mean different things to different people without a shared reference.", decision: "Ask for examples, brand standards or specific quality expectations.", category: "Design", priority: "Medium" },
  { regex: /\bpremium\b/ig, reason: "“Premium” is subjective without examples or evaluation criteria.", decision: "Ask for references and the qualities that should make the result feel premium.", category: "Design", priority: "Medium" },
  { regex: /\bsimple\b/ig, reason: "“Simple” does not identify which user tasks or functions are in scope.", decision: "Ask which essential tasks and functions must be included.", category: "Feature", priority: "High" },
  { regex: /\b(?:user[ -]?friendly|intuitive)\b/ig, reason: "This describes a desired experience without defining users, tasks or a way to evaluate usability.", decision: "Identify the target users, critical tasks and usability expectations.", category: "Design", priority: "Medium" },
  { regex: /\b(?:quickly|asap|soon|fast)\b/ig, reason: "This wording does not establish a measurable deadline or performance threshold.", decision: "Confirm an exact calendar date, milestone or measurable response-time target.", category: "Timeline", priority: "High" },
  { regex: /\bnext month\b/ig, reason: "This is a relative date and does not identify an exact calendar deadline without a reference date.", decision: "Confirm the exact launch date and relevant timezone.", category: "Timeline", priority: "High" },
  { regex: /\bnext week\b/ig, reason: "This is a relative date and does not identify an exact calendar deadline without a reference date.", decision: "Confirm the exact calendar date and relevant timezone.", category: "Timeline", priority: "High" },
  { regex: /\bby\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/ig, reason: "A weekday deadline is relative to an unstated reference date and may be interpreted differently.", decision: "Confirm the exact calendar date and timezone.", category: "Timeline", priority: "High" },
  { regex: /\bthis weekend\b/ig, reason: "This is a relative time window without an explicit calendar start and end date.", decision: "Confirm the exact dates and cutoff time.", category: "Timeline", priority: "High" },
  { regex: /\bwithin\s+\d+\s+(?:business\s+)?(?:days?|weeks?|months?)\b/ig, reason: "A duration is stated, but the start point, dependencies and completion cutoff may still be unclear.", decision: "Confirm when the duration starts and whether dependencies or review time are included.", category: "Timeline", priority: "High" },
  { regex: /\b(?:complete|fully featured|all necessary|everything)\b/ig, reason: "This wording leaves the scope open-ended and may be interpreted differently.", decision: "List the included functions, exclusions and acceptance criteria.", category: "Scope", priority: "High" }
];

const MISSING_TEMPLATES = [
  { key: "page-count", field: "Page count and page list", category: "Scope", priority: "High", why: "The request does not establish the complete page or screen list and quantities.", question: "Which pages or screens are required, and how many of each?", test: /\b(?:home|about|services?|products?|pricing|contact|portfolio|team|faq|blog|terms|privacy)\b\s*(?:,|and|&)\s*\b(?:home|about|services?|products?|pricing|contact|portfolio|team|faq|blog|terms|privacy)\b(?:\s*(?:,|and|&)\s*\b(?:home|about|services?|products?|pricing|contact|portfolio|team|faq|blog|terms|privacy)\b)*(?:\s+pages?)?|\b(?:pages?|screens?)\s*(?:include|are|:)\s*(?:home|about|services?|products?|pricing|contact|portfolio|team|faq|blog|terms|privacy)\b/i },
  { key: "admin-capabilities", field: "Admin panel capabilities", category: "Feature", priority: "High", why: "An admin panel is named, but its permitted tasks and user roles are not defined.", question: "What should the admin panel allow administrators to create, view, update, approve or manage?", requires: /\badmin(?:istrator)?\s+(?:panel|dashboard)\b/i, test: /\b(?:manage|create|edit|update|delete|approve|moderate|roles|permissions)\b/i, excluded: /\b(?:no|not|without|exclude|excluding|do not|does not|don.t|doesn.t|is not|isn.t|must not|mustn.t|should not|shouldn.t|cannot|can.t)\s+(?:(?:include|support|require|offer|provide)\s+)?(?:(?:an?|the)\s+)?admin(?:istrator)?\s+(?:panel|dashboard)\b/i },
  { key: "commerce-flow", field: "Online purchase and payment flow", category: "Feature", priority: "High", why: "The request describes a retail or commerce context but does not state whether customers must purchase and pay online.", question: "Should customers be able to add products to a cart and complete payment online?", requires: /\b(?:online store|e-?commerce|shop|clothing|product pages?|sell products|shopping cart)\b/i, test: /\b(?:checkout|cart|payments?|pay online|purchase|buy online|razorpay|stripe|paypal)\b/i, excluded: /\b(?:no|not|without|exclude|excluding|do not|does not|don.t|doesn.t|is not|isn.t|must not|mustn.t|should not|shouldn.t|cannot|can.t)\s+(?:(?:include|support|require|offer|provide)\s+)?(?:(?:an?|the)\s+)?(?:online\s+)?(?:payments?|checkout|cart|purchas(?:e|ing)|buying)\b/i },
  { key: "design-direction", field: "Design direction and references", category: "Design", priority: "Medium", why: "No specific visual direction, brand guidance or reference is provided.", question: "Do you have brand guidelines, design references or examples of websites you like?", test: /\b(?:design reference|brand guideline|style guide|figma|visual direction|colour palette|color palette)\b/i, suppressIf: /\b(?:modern|professional|premium|simple|user[ -]?friendly|intuitive)\b/i },
  { key: "timeline", field: "Exact timeline and launch date", category: "Timeline", priority: "High", why: "No exact calendar deadline or agreed milestone schedule is stated.", question: "What is the exact target launch date, including the timezone if relevant?", test: /\b(?:by\s+\d{1,2}\s+[a-z]+|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/i, suppressIf: /\b(?:quickly|asap|soon|fast|next month|next week|this weekend|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i },
  { key: "content-assets", field: "Content and asset ownership", category: "Responsibility", priority: "Medium", why: "The request does not identify who supplies and approves text, images, product information or brand assets.", question: "Who will provide and approve the text, images, product data and brand assets?", test: /\b(?:client will provide|we will provide|i will provide|supplied by|provided by|assets provided|content provided)\b/i },
  { key: "acceptance", field: "Acceptance criteria and definition of done", category: "Acceptance", priority: "Medium", why: "The request does not define how the client will decide that the work is complete and acceptable.", question: "What specific conditions must be met for you to approve the completed work?", test: /\b(?:acceptance criteria|definition of done|success criteria|approved when|must pass)\b/i },
  { key: "responsibilities", field: "Client and team responsibilities", category: "Responsibility", priority: "Medium", why: "The request does not allocate approvals, access, feedback or other project responsibilities.", question: "Who will provide access, review deliverables and give final approval?", test: /\b(?:client will|we will|i will|responsible for|owner of|approver)\b/i },
  { key: "technical-constraints", field: "Technical constraints and platform requirements", category: "Constraint", priority: "Low", why: "No required platform, technology, browser support or technical constraint is stated.", question: "Are there any required technologies, platforms, browsers or technical constraints?", test: /\b(?:must use|should use|built with|using\s+(?:react|next|wordpress|shopify|python|java|flutter|vue|angular)|shopify|woocommerce|razorpay|stripe|firebase|supabase|do not use|don.t use|must not use|browser support|hosting provider|api integration)\b/i },
  { key: "audience", field: "Target users and audience", category: "Objective", priority: "Medium", why: "The request does not identify the people who will use the product or the audience it must serve.", question: "Who are the primary users or audience, and what are the most important needs they should be able to address?", requires: /\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|software|system|landing page|dashboard|portal|store)\b/i, test: /\b(?:target users?|target audience|intended users?|customers?|patients?|nurses?|students?|employees?|coaches?|parents?|children|visitors?)\b/i },
  { key: "integrations", field: "External integrations and data sources", category: "Integration", priority: "Medium", why: "The request does not state whether the product must connect to external systems, APIs or data sources.", question: "Does this product need to connect to any external services, APIs or existing data sources? If so, which ones?", requires: /\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|software|system|dashboard|portal|store)\b/i, test: /\b(?:integrat(?:e|es|ed|ion|ions)|API|CRM|ERP|webhook|third[ -]party|external service|data source|sync(?:hronise|hronize)?|shipping|razorpay|stripe|paypal|GST invoice)\b/i },
  { key: "budget", field: "Budget and commercial constraints", category: "Constraint", priority: "Medium", why: "No budget range or commercial constraint is stated; this may affect scope and feasibility when an estimate or proposal is prepared.", question: "Is there an approved budget range or any commercial constraint the proposed scope must respect?", requires: /\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|software|system|landing page|dashboard|portal|store)\b/i, test: /\b(?:budget|price range|spend limit|cost limit|project cost|total cost|approved amount)\b.{0,32}(?:₹|INR\b|Rs\.?\s?\d|\$|USD\b|€|EUR\b|£|GBP\b|\d)|(?:₹|INR\b|Rs\.?\s?\d|\$|USD\b|€|EUR\b|£|GBP\b|\d).{0,32}\b(?:budget|price range|spend limit|cost limit|project cost|total cost|approved amount)\b/i },
  { key: "deployment", field: "Hosting, deployment and domain ownership", category: "Operations", priority: "Medium", why: "The request does not establish where the product will be hosted, who controls deployment access or who owns the required domain and infrastructure.", question: "Where should the product be hosted, and who will provide and manage the domain, hosting account and deployment access?", requires: /\b(?:website|web site|web app|web application|platform|software|system|dashboard)\b/i, test: /\b(?:host(?:ing|ed)?|deploy(?:ment|ed)?|domain|server|cloud provider|production environment|go live)\b/i },
  { key: "post-launch", field: "Post-launch support and maintenance", category: "Operations", priority: "Low", why: "The request does not define whether updates, bug fixes, monitoring, training or ongoing support are expected after launch.", question: "Is post-launch support or maintenance required, and what period and responsibilities should it cover?", requires: /\b(?:website|web site|web app|web application|mobile app|application|platform|software|system)\b/i, test: /\b(?:maintenance|support period|bug fixes|monitoring|training|warranty|service level|SLA)\b/i },
  { key: "data-security", field: "Data privacy, security and access requirements", category: "Security", priority: "High", why: "The request refers to user, personal, patient, financial or other sensitive data but does not fully define the required protection, access and retention controls.", question: "What data may the product collect or process, who may access it, and what privacy, security and retention rules must it follow?", requires: /\b(?:patient|health|medical|personal data|sensitive data|customer data|financial data|payment data|user data|employee data|student data)\b/i, test: /\b(?:privacy policy|data retention|encrypt(?:ion|ed)?|access control|role[ -]based access|consent|anonymi[sz]ation|deletion policy|security requirement)\b/i }
];

function makeId(prefix, index) {
  return `${prefix}-${index + 1}`;
}

function safePriority(value) {
  return PRIORITIES.includes(value) ? value : "Medium";
}

function findCategory(text) {
  for (const item of CATEGORY_KEYWORDS) {
    if (item.patterns.some((pattern) => pattern.test(text))) return item.category;
  }
  return "Other";
}

/** Infer grammatical polarity from the source immediately surrounding an evidence span. */
function inferPolarity(source, start, end) {
  const before = source.slice(Math.max(0, start - 72), start);
  const after = source.slice(end, Math.min(source.length, end + 42));
  const quote = source.slice(start, end);
  const negativeQuote = /^\s*(?:no|do not|does not|don't|doesn't|doesnt|must not|mustn't|should not|shouldn't|is not|isn't|are not|aren't|cannot|can't|never|without|exclude|excluding|avoid)\b/i;
  const negativeWithinQuote = /\b(?:must|should|do|does|is|are|can|could|will|would|may)\s+not\b|\b(?:don't|doesn't|doesnt|mustn't|shouldn't|isn't|aren't|can't|cannot|never)\b|\bwithout\s+(?:any\s+)?(?:storing|collecting|processing|retaining|sharing|tracking|payments?|login|accounts?)\b/i;
  const negativeBefore = /(?:\b(?:no|not|never|without|exclude|excluding|avoid|cannot|can't|mustn't|shouldn't|don't|doesn't|doesnt|do not|does not|must not|should not|is not|isn't|are not|aren't)\s+(?:(?:include|use|support|store|collect|process|require|offer|provide|enable|allow|have)\s+)?(?:[\w-]+\s*){0,3})$/i;
  const conditionalBefore = /\b(?:if possible|if needed|if time allows|if time permits|time permitting|optionally|optional|where applicable|when required|only if|subject to|provided that)(?:[,;:]?\s+[\w-]+){0,5}\s*$/i;
  const conditionalQuote = /^\s*(?:if possible|if needed|if time allows|if time permits|optionally|where applicable|subject to|provided that)\b/i;
  const negativeAfter = /^\s*(?:is not required|must not|should not|is excluded)\b/i;
  if (negativeQuote.test(quote) || negativeWithinQuote.test(quote) || negativeBefore.test(before) || negativeAfter.test(after)) return "negative";
  if (conditionalBefore.test(before) || conditionalQuote.test(quote)) return "conditional";
  return "positive";
}

function addRequirement(list, source, quote, category, status, rationale, isDeliverable = false, startHint = 0) {
  if (!quote) return;
  const start = source.indexOf(quote, Math.max(0, startHint));
  if (start < 0) return;
  if (list.some((item) => item.evidence.toLowerCase() === quote.toLowerCase())) return;
  const polarity = inferPolarity(source, start, start + quote.length);
  const effectiveStatus = polarity === "conditional" ? "Unclear" : status;
  list.push({
    id: makeId("req", list.length),
    status: effectiveStatus,
    category,
    statement: quote,
    evidence: quote,
    start,
    end: start + quote.length,
    rationale: polarity === "negative" ? `Explicit exclusion or prohibition in the request. ${rationale}` : polarity === "conditional" ? `The request makes this dependent on a condition that has not been resolved. ${rationale}` : rationale,
    polarity,
    isDeliverable: Boolean(isDeliverable && polarity === "positive")
  });
}

function addPatternMatches(source, list, patterns) {
  for (const item of patterns) {
    const matcher = new RegExp(item.regex.source, item.regex.flags.includes("g") ? item.regex.flags : `${item.regex.flags}g`);
    for (const match of source.matchAll(matcher)) {
      const quote = match[0];
      const start = match.index || 0;
      if (item.skipWhenNegative && inferPolarity(source, start, start + quote.length) === "negative") continue;
      addRequirement(list, source, quote, item.category, item.status || "Confirmed", item.rationale, item.deliverable || false, start);
    }
  }
}

function hasExplicitExclusion(source, regex) {
  regex.lastIndex = 0;
  return regex.test(source);
}

function extractPhraseList(source, list) {
  const patterns = [
    /\b(?:must include|must have|should include|should have|needs to include|needs|requires|require|includes|include|including)\s+(?:an?\s+)?([^;.!?]+)/gi
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const segment = match[1] || "";
      const pieces = segment.split(/\s+(?:and|&|or)\s+/i);
      for (const piece of pieces) {
        const trimmed = piece.trim().replace(/^(?:a|an|the)\s+/i, "").replace(/[.!?]+$/, "");
        if (trimmed.length < 3 || trimmed.length > 90) continue;
        const exactStart = source.indexOf(trimmed, match.index);
        if (exactStart < 0) continue;
        const category = findCategory(trimmed);
        const isDeliverable = /\b(?:page|panel|dashboard|form|website|application|platform|report|document|workflow|app)\b/i.test(trimmed);
        addRequirement(list, source, trimmed, category, "Confirmed", "Explicitly stated in the request. Review the surrounding context before treating it as final scope.", isDeliverable, exactStart);
      }
    }
  }
}

/** Extract explicit user/role capabilities without guessing application features. */
function extractActorCapabilities(source, list) {
  const patterns = [
    /\b(?:users?|customers?|admins?|administrators?|teachers?|parents?|employees?|patients?|nurses?|members?|visitors?)\s+(?:can|may|must|should)\s+(?:be able to\s+)?[^;.!?\n]{2,180}/gi,

  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const start = match.index || 0;
      const quote = match[0].trim();
      if (quote.length > 180) continue;
      // Keep the actor attached to a single capability; do not collapse multiple capabilities into one.
      const nestedFeatures = list.filter((item) => item.category === "Feature" && item.start >= start && item.end <= start + quote.length);
      if (nestedFeatures.length > 1) continue;
      for (const nested of nestedFeatures) {
        const index = list.indexOf(nested);
        if (index >= 0) list.splice(index, 1);
      }
      const dataHandling = /\b(?:patient|personal|sensitive|customer|user|employee|student)\s+(?:data|information|records?)\b|\b(?:store|collect|process|retain|delete|encrypt)\b/i.test(quote);
      const category = dataHandling ? "Constraint" : "Feature";
      addRequirement(list, source, quote, category, "Confirmed", dataHandling ? "An explicit data-handling constraint is stated in the request." : "An explicit user or product capability is stated in the request.", !dataHandling, start);
    }
  }
}

/** Extract an enumerated page/screen list as one source-backed scope statement. */
function extractNamedPageList(source, list) {
  const names = "(?:home|about|services?|products?|pricing|contact|portfolio|team|faq|blog|terms|privacy|features?|careers?|support)";
  const pattern = new RegExp(`\\b(${names}\\s*(?:,|and|&)\\s*){1,}${names}\\s+pages?\\b`, "gi");
  for (const match of source.matchAll(pattern)) {
    const start = match.index || 0;
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const item = list[index];
      if (item.category === "Deliverable" && item.start >= start && item.end <= start + match[0].length) list.splice(index, 1);
    }
    addRequirement(list, source, match[0], "Deliverable", "Confirmed", "The request explicitly enumerates page types.", true, start);
  }
}

/** Extract quantities as source-backed constraints without assuming they are features. */
function extractScopeQuantities(source, list) {
  const pattern = /\b\d{1,3}(?:,\d{2,3})*(?:\.\d+)?\s+(?:pages?|screens?|products?|items?|users?|accounts?|appointments?|locations?|branches?)\b/gi;
  for (const match of source.matchAll(pattern)) {
    const quote = match[0];
    const start = match.index || 0;
    if (/\b(?:pages?|screens?)\b/i.test(quote) && list.some((item) => item.category === "Deliverable" && item.start <= start && item.end >= start + quote.length)) continue;
    const category = /\b(?:pages?|screens?)\b/i.test(quote) ? "Deliverable" : "Constraint";
    addRequirement(list, source, quote, category, "Confirmed", "A quantity is explicitly stated. Confirm the complete list and its scope before estimation.", category === "Deliverable", start);
  }
}

/** Return true only for a complete, calendar-valid date with an unambiguous year. */
function isValidFullCalendarDate(phrase) {
  const iso = phrase.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const [, yearText, monthText, dayText] = iso;
    const year = Number(yearText), month = Number(monthText), day = Number(dayText);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  // Numeric day/month formats are deliberately unresolved because the order is locale-dependent.
  if (/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(phrase)) return false;

  const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  let dayText = null, monthText = null, yearText = null;
  let match = phrase.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${months})\\s+(\\d{4})\\b`, "i"));
  if (match) [, dayText, monthText, yearText] = match;
  else {
    match = phrase.match(new RegExp(`\\b(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,)?\\s+(\\d{4})\\b`, "i"));
    if (match) [, monthText, dayText, yearText] = match;
  }
  if (!dayText || !monthText || !yearText) return false;
  const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].findIndex((prefix) => monthText.toLowerCase().startsWith(prefix)) + 1;
  const year = Number(yearText), day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return month > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Rule-based analysis used only when no hosted model is configured. */
export function analyseWithRules(source) {
  const requirements = [];

  // Explicit project/product purpose.
  const projectMatch = source.match(/\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|portal|store|landing page)\s+for\s+(?:my|our|the)\s+(?:[\w-]+\s+){0,4}(?:business|company|brand|store|startup|organisation|organization|clinic|school|salon|campaign|team)\b/i);
  if (projectMatch) {
    addRequirement(requirements, source, projectMatch[0], "Project objective", "Confirmed", "The project type and its stated context appear explicitly in the original request.", true);
  } else {
    const projectType = source.match(/\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|portal|store|landing page|Shopify store)\b/i);
    if (projectType) addRequirement(requirements, source, projectType[0], "Deliverable", "Confirmed", "The requested product type is explicitly named.", true);
  }

  const known = [
    { regex: /\b(?:product|service|pricing|landing|home|about|contact|portfolio|team|faq|blog|terms|privacy)\s+pages?\b/i, category: "Deliverable", deliverable: true },
    { regex: /\b(?:admin|administrator|analytics|employee|student|customer|member)\s+(?:dashboard|portal)\b/i, category: "Deliverable", deliverable: true },
    { regex: /\b(?:shopify|online|e-?commerce)\s+store\b/i, category: "Deliverable", deliverable: true },
    { regex: /\b(?:product|service)\s+(?:catalog|catalogue)\b/i, category: "Deliverable", deliverable: true },
    { regex: /\badmin(?:istrator)?\s+(?:panel|dashboard)\b/i, category: "Feature", deliverable: true },
    { regex: /\blanding page\b/i, category: "Deliverable", deliverable: true },
    { regex: /\bcontact form\b/i, category: "Feature", deliverable: true },
    { regex: /\b(?:user accounts?|authentication|login|sign[ -]?up)\b/i, category: "Feature", deliverable: true },
    { regex: /\b(?:shopping cart|checkout|payment gateway|online payments?|Razorpay payments?|shipping integration|GST invoices?|email sign[ -]?up|email signup|tracking|analytics)\b/i, category: "Feature", deliverable: true },
    { regex: /\b(?:search|filter|booking|appointments?|notifications?|reports?|analytics|file upload|export|upload assignments?|manage users?|view notices?|show patient notices?|display notices?|email signup)\b/i, category: "Feature", deliverable: true },
    { regex: /\b(?:show|display|view)\s+(?:[a-z-]+\s+){0,3}(?:notices?|announcements?|assignments?|appointments?|records?|reports?)\b/gi, category: "Feature", deliverable: true },
    { regex: /\b(?:responsive|mobile[ -]friendly|desktop support)\b/gi, category: "Design", deliverable: false },
    { regex: /\b(?:no|without|exclude|excluding|do not|does not|doesn.t|is not|isn.t|are not|aren.t|cannot|can.t|must not|mustn.t|should not|shouldn.t)\s+(?:(?:include|support|require|use|offer|provide)\s+)?(?:(?:an?|the)\s+)?(?:online\s+)?(?:login|sign[ -]?up|authentication|payments?|checkout|shopping cart|online shopping|admin panel|admin dashboard|analytics|tracking|notifications?|cookies?|advertising|ads)\b/gi, category: "Feature", deliverable: false }
  ];
  for (const item of known) {
    const matcher = new RegExp(item.regex.source, item.regex.flags.includes("g") ? item.regex.flags : `${item.regex.flags}g`);
    for (const match of source.matchAll(matcher)) {
      const matchStart = match.index || 0;
      const polarity = inferPolarity(source, matchStart, matchStart + match[0].length);
      // A negative item is only added from the complete exclusion phrase; avoid a nested positive match.
      if (polarity === "negative" && !/^\s*(?:no|without|exclude|excluding|do not|does not|doesn.t|is not|isn.t|are not|aren.t|cannot|can.t|must not|mustn.t|should not|shouldn.t)\b/i.test(match[0]) && /\b(?:no|without|exclude|excluding|do not|does not|doesn.t|is not|isn.t|are not|aren.t|cannot|can.t|must not|mustn.t|should not|shouldn.t)\s+(?:(?:include|support|require|use|offer|provide)\s+)?(?:(?:an?|the)\s+)?(?:online\s+)?(?:login|sign[ -]?up|authentication|payments?|checkout|shopping cart|online shopping|admin panel|admin dashboard|analytics|tracking|notifications?|cookies?|advertising|ads)\b/i.test(source.slice(Math.max(0, matchStart - 32), matchStart + match[0].length))) continue;
      addRequirement(requirements, source, match[0], item.category, "Confirmed", "This capability or deliverable is explicitly named in the request.", item.deliverable, matchStart);
    }
  }

  extractPhraseList(source, requirements);
  extractActorCapabilities(source, requirements);
  extractNamedPageList(source, requirements);
  extractScopeQuantities(source, requirements);

  // Explicitly extract absolute dates and stated responsibilities/constraints when present.
  const absoluteDatePatterns = [
    /\b(?:deadline|launch date|delivery date|target date)\s*(?:is|:|of)?\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/gi,
    /\b(?:deadline|launch date|delivery date|target date)\s*(?:is|:|of)?\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?\b/gi,
    /\b(?:by|before|on|launch(?:ed)? on|deliver(?:ed)? by)\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?\b/gi,
    /\b(?:by|before|on|launch(?:ed)? on|deliver(?:ed)? by)\s+\d{4}-\d{2}-\d{2}\b/gi,
    /\b(?:by|before|on|launch(?:ed)? on|deliver(?:ed)? by)\s+\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi
  ];
  for (const datePattern of absoluteDatePatterns) {
    for (const absoluteDate of source.matchAll(datePattern)) {
      const phrase = absoluteDate[0];
      const start = absoluteDate.index || 0;
      const status = isValidFullCalendarDate(phrase) ? "Confirmed" : "Unclear";
      addRequirement(requirements, source, phrase, "Timeline", status,
        status === "Confirmed" ? "A calendar date including a year is explicitly stated. Confirm any timezone or delivery cutoff with the client." : "The date is incomplete or its numeric order may be ambiguous. Confirm the calendar date, year and timezone.", false, start);
    }
  }

  // Monetary values are extracted as complete spans, including grouping separators and decimals.
  const monetaryPattern = /(?:₹|INR\s?|Rs\.?\s?|\$|USD\s?|€|EUR\s?|£|GBP\s?)\s?(?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?|\b\d+(?:,\d{3})+(?:\.\d{1,2})?\s?(?:INR|rupees?|USD|dollars?|EUR|euros?|GBP|pounds?)\b/gi;
  for (const match of source.matchAll(monetaryPattern)) {
    addRequirement(requirements, source, match[0], "Constraint", "Confirmed", "A monetary value is explicitly stated. Confirm whether it represents a budget, price, fee or another amount before treating it as a project budget.", false);
  }

  // Explicit technology choices and exclusions are separate constraints; exclusions are never deliverables.
  const technologyPatterns = [
    { regex: /\b(?:do not|does not|don't|doesn't|must not|mustn't|should not|shouldn't|avoid|never)\s+(?:use|build with|develop with)\s+(?:the\s+)?(?:React(?:\.js)?|Next(?:\.js)?|Vue(?:\.js)?|Angular|Flutter|Dart|WordPress|Shopify|Python|Java|Node(?:\.js)?|PHP|Laravel|Django|FastAPI|Firebase|Supabase)\b/gi, category: "Constraint", rationale: "An explicit technology exclusion is stated in the request." },
    { regex: /\b(?:do not|don't|must not|should not|never)\s+(?:store|collect|process|retain|share|transmit)\s+(?:any\s+)?(?:personal|patient|customer|sensitive|user)?\s*(?:data|information|records)\b/gi, category: "Constraint", rationale: "An explicit data-handling prohibition is stated in the request." },
    { regex: /\b(?:must use|should use|use|built with|using|develop(?:ed)? in|written in)\s+(?:the\s+)?(?:React(?:\.js)?|Next(?:\.js)?|Vue(?:\.js)?|Angular|Flutter|Dart|WordPress|Shopify|Python|Java|Node(?:\.js)?|PHP|Laravel|Django|FastAPI|Firebase|Supabase)\b/gi, category: "Constraint", rationale: "An explicit technology choice is stated in the request.", skipWhenNegative: true }
  ];
  addPatternMatches(source, requirements, technologyPatterns.map((item) => ({ ...item, status: "Confirmed", deliverable: false })));
  const responsibility = source.match(/\b(?:client will provide|we will provide|i will provide|content supplied by the client|assets provided by the client|provided by us)\b/i);
  if (responsibility) addRequirement(requirements, source, responsibility[0], "Responsibility", "Confirmed", "A responsibility is explicitly allocated in the request.", false);
  const acceptance = source.match(/\b(?:acceptance criteria|definition of done|approved when|must pass)\b/i);
  if (acceptance) addRequirement(requirements, source, acceptance[0], "Acceptance", "Confirmed", "The request explicitly references acceptance or completion criteria.", false);

  // Vague language is represented as an Unclear item with an exact source span.
  for (const vague of VAGUE_PATTERNS) {
    vague.regex.lastIndex = 0;
    for (const match of source.matchAll(vague.regex)) {
      addRequirement(requirements, source, match[0], vague.category, "Unclear", vague.reason, false);
    }
  }

  // Bare short requests should still produce a review, but not an invented confirmed scope.
  if (requirements.length === 0) {
    const firstSentence = source.split(/[.!?\n]/).map((part) => part.trim()).find(Boolean);
    if (firstSentence) {
      addRequirement(requirements, source, firstSentence.slice(0, Math.min(firstSentence.length, 120)), "Other", "Unclear", "The request does not contain enough structured detail for a reliable atomic requirement extraction. Review the intended outcome with the client.", false);
    }
  }

  const missingDecisions = [];
  const projectIsDigital = /\b(?:website|web site|web app|web application|mobile app|mobile application|application|app|platform|software|system|landing page|dashboard|portal|online store|shopify store|e-?commerce|booking system)\b/i.test(source);
  for (const template of MISSING_TEMPLATES) {
    if (template.requires && !template.requires.test(source)) continue;
    if (!template.requires && template.key === "design-direction" && !projectIsDigital) continue;
    if (template.requires && template.test.test(source)) continue;
    if (!template.requires && template.test.test(source)) continue;
    if (template.key === "page-count" && /\b\d+\s+(?:pages?|screens?)\b/i.test(source)) {
      missingDecisions.push({
        id: makeId("missing", missingDecisions.length),
        field: "Page list",
        category: template.category,
        explanation: "A page or screen quantity is stated, but the complete list of page or screen types is not specified.",
        priority: template.priority,
        question: "Which specific pages or screens should make up the stated total?",
        status: "Missing",
        notApplicable: false
      });
      continue;
    }
    if (template.suppressIf?.test(source)) continue;
    if (template.excluded && hasExplicitExclusion(source, template.excluded)) continue;
    // The project-type gate keeps the coverage review relevant to the submitted request.
    if (!projectIsDigital && ["page-count", "design-direction", "commerce-flow", "admin-capabilities"].includes(template.key)) continue;
    missingDecisions.push({
      id: makeId("missing", missingDecisions.length),
      field: template.field,
      category: template.category,
      explanation: template.why,
      priority: template.priority,
      question: template.question,
      status: "Missing",
      notApplicable: false
    });
  }

  return buildResult(source, { requirements, missingDecisions, mode: "rules" });
}

function isModelObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function findUnambiguousEvidenceSpan(source, evidence) {
  const spans = [];
  let from = 0;
  while (from <= source.length - evidence.length) {
    const start = source.indexOf(evidence, from);
    if (start < 0) break;
    spans.push({ start, end: start + evidence.length, polarity: inferPolarity(source, start, start + evidence.length) });
    from = start + Math.max(evidence.length, 1);
  }
  if (spans.length === 0) return null;
  const polarities = new Set(spans.map((span) => span.polarity));
  if (polarities.size > 1) throw new Error("An evidence phrase appears in conflicting contexts. The model must return a longer quotation that identifies the intended occurrence.");
  return spans[0];
}

function findMissingTemplateForModelField(field) {
  const value = String(field || "").toLowerCase();
  const aliases = [
    [/page|screen/, "page-count"], [/admin|administrator/, "admin-capabilities"],
    [/payment|checkout|commerce|purchase/, "commerce-flow"], [/design|visual|brand/, "design-direction"],
    [/timeline|deadline|launch|date|schedule/, "timeline"], [/content|asset/, "content-assets"],
    [/acceptance|definition of done/, "acceptance"], [/responsibilit|approval owner/, "responsibilities"],
    [/technical|technology|platform|browser/, "technical-constraints"], [/audience|target user|customer segment/, "audience"],
    [/integration|data source|api connection/, "integrations"], [/budget|commercial|cost limit|price range/, "budget"],
    [/hosting|deployment|domain/, "deployment"], [/maintenance|post.launch|support/, "post-launch"],
    [/privacy|security|data access|retention/, "data-security"]
  ];
  const key = aliases.find(([pattern]) => pattern.test(value))?.[1];
  return MISSING_TEMPLATES.find((template) => template.key === key) || null;
}

function validateModelMissingDecisionAgainstSource(source, item, index) {
  const template = findMissingTemplateForModelField(item.field);
  if (!template) return {
    id: makeId("missing", index), field: item.field.trim(), category: item.category.trim(),
    explanation: item.explanation.trim(), priority: safePriority(item.priority), question: item.question.trim(),
    status: "Missing", notApplicable: false
  };

  if (template.requires && !template.requires.test(source)) return null;
  if (template.excluded && hasExplicitExclusion(source, template.excluded)) return null;
  if (template.test && template.test.test(source)) return null;

  if (template.key === "page-count" && /\b\d+\s+(?:pages?|screens?)\b/i.test(source)) {
    return {
      id: makeId("missing", index), field: "Page list", category: template.category,
      explanation: "A page or screen quantity is stated, but the complete list of page or screen types is not specified.",
      priority: template.priority, question: "Which specific pages or screens should make up the stated total?",
      status: "Missing", notApplicable: false
    };
  }

  return {
    id: makeId("missing", index), field: item.field.trim(), category: item.category.trim(),
    explanation: item.explanation.trim(), priority: safePriority(item.priority), question: item.question.trim(),
    status: "Missing", notApplicable: false
  };
}

/** Strict validation for model-supplied analysis; exact quotes and offsets are server-derived. */
export function validateModelPayload(source, payload) {
  if (!isModelObject(payload) || !Array.isArray(payload.requirements) || !Array.isArray(payload.missingDecisions)) {
    throw new Error("The analysis provider returned an invalid structured response.");
  }
  const requirements = [];
  for (const [index, item] of payload.requirements.entries()) {
    if (!isModelObject(item)) throw new Error("A requirement item was not a valid object.");
    const { status, category, statement, evidence, rationale, isDeliverable } = item;
    if (!["Confirmed", "Unclear"].includes(status)) throw new Error("The model returned an unsupported requirement status.");
    if (typeof statement !== "string" || typeof evidence !== "string" || !evidence.trim() || statement !== evidence) {
      throw new Error("A requirement was missing its exact source quotation.");
    }
    const sourceSpan = findUnambiguousEvidenceSpan(source, evidence);
    if (!sourceSpan) throw new Error("An evidence quotation did not exactly match the original request.");
    if (typeof rationale !== "string" || !rationale.trim()) throw new Error("A requirement was missing its explanation.");
    if (typeof category !== "string" || category.length > 40) throw new Error("A requirement category was invalid.");
    if (typeof isDeliverable !== "boolean") throw new Error("A deliverable classification was invalid.");
    const { start, end, polarity } = sourceSpan;
    const validatedStatus = polarity === "conditional" ? "Unclear" : polarity === "negative" ? "Confirmed" : status;
    const validatedRationale = polarity === "conditional"
      ? `The request makes this dependent on an unresolved condition. ${rationale.trim()}`
      : polarity === "negative"
        ? `Explicit exclusion or prohibition in the request. ${rationale.trim()}`
        : rationale.trim();
    requirements.push({
      id: makeId("req", index), status: validatedStatus, category, statement, evidence,
      start, end, rationale: validatedRationale, polarity,
      isDeliverable: isDeliverable && polarity === "positive"
    });
  }

  const missingDecisions = [];
  for (const [index, item] of payload.missingDecisions.entries()) {
    if (!isModelObject(item)) throw new Error("A missing-decision item was not a valid object.");
    const fields = ["field", "category", "explanation", "question"];
    if (fields.some((key) => typeof item[key] !== "string" || !item[key].trim())) throw new Error("A missing-decision item was incomplete.");
    if (item.field.length > 120 || item.explanation.length > 500 || item.question.length > 300) throw new Error("A missing-decision item exceeded its allowed size.");
    const validatedMissing = validateModelMissingDecisionAgainstSource(source, item, index);
    if (validatedMissing) missingDecisions.push(validatedMissing);
  }
  return buildResult(source, { requirements, missingDecisions, mode: "ai" });
}

function uniqueBy(items, getKey) {
  const seen = new Set();
  return items.filter((item) => {
    const key = getKey(item).toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function questionForUnclear(item) {
  const phrase = item.evidence;
  const text = phrase.toLowerCase();
  if (/modern|professional|premium|design/.test(text)) return { question: "Do you have design references, brand guidelines or specific visual preferences we should follow?", priority: "Medium", reason: "Clarifies the intended design direction." };
  if (/quickly|asap|soon|fast|next month|next week|this weekend|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)/.test(text)) return { question: "What is the exact target date or milestone schedule?", priority: "High", reason: "A dated schedule is needed before delivery commitments can be assessed." };
  if (/simple|intuitive|user-friendly/.test(text)) return { question: "Which user tasks should be straightforward, and how will you judge that the experience is easy to use?", priority: "Medium", reason: "Turns a subjective experience goal into reviewable expectations." };
  return { question: `Could you clarify what you mean by “${phrase}” and provide a specific example or measurable expectation?`, priority: "Medium", reason: item.rationale };
}

function fieldValue(values) {
  return values.length ? values : ["To be confirmed"];
}

export function buildResult(source, analysis) {
  const requirements = uniqueBy(analysis.requirements || [], (item) => `${item.status}:${item.evidence}`)
    .map((item, index) => ({ ...item, id: makeId("req", index) }));
  const missingDecisions = uniqueBy(analysis.missingDecisions || [], (item) => item.field)
    .map((item, index) => ({ ...item, id: makeId("missing", index), notApplicable: Boolean(item.notApplicable) }));
  const integrity = deriveScopeIntegrity(requirements, missingDecisions, source);

  const unclear = requirements.filter((item) => item.status === "Unclear");
  const confirmed = requirements.filter((item) => item.status === "Confirmed");
  const positiveConfirmed = confirmed.filter((item) => item.polarity === "positive");
  const unresolvedRequirements = requirements.filter((item) => item.status === "Unclear" || item.polarity === "conditional");
  const unresolvedFromRequirements = unresolvedRequirements.map((item) => ({
    id: `task-${item.id}`,
    text: `${item.polarity === "conditional" ? "Confirm conditional requirement" : "Clarify"} “${item.evidence}”: ${item.rationale}`,
    linkedId: item.id,
    completed: false,
    notApplicable: false
  }));
  const unresolvedFromMissing = missingDecisions.map((item) => ({
    id: `task-${item.id}`,
    text: `${item.field}: ${item.explanation}`,
    linkedId: item.id,
    completed: false,
    notApplicable: item.notApplicable
  }));

  const confirmedDeliverables = confirmed.filter((item) => item.isDeliverable).map((item, index) => ({
    id: `deliverable-${index + 1}`, text: item.statement, linkedId: item.id, completed: false
  }));

  const questions = [];
  for (const item of unclear) {
    const prepared = questionForUnclear(item);
    questions.push({
      id: `question-${questions.length + 1}`, question: prepared.question,
      priority: prepared.priority, reason: prepared.reason, linkedId: item.id
    });
  }
  for (const item of missingDecisions.filter((entry) => !entry.notApplicable)) {
    questions.push({
      id: `question-${questions.length + 1}`, question: item.question,
      priority: safePriority(item.priority), reason: item.explanation, linkedId: item.id
    });
  }
  for (const conflict of integrity.conflicts) {
    questions.push({
      id: `question-${questions.length + 1}`, question: conflict.question,
      priority: "High", reason: conflict.explanation, linkedId: conflict.id
    });
  }
  const priorityOrder = { High: 0, Medium: 1, Low: 2 };
  const uniqueQuestions = uniqueBy(questions, (item) => item.question);
  uniqueQuestions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  uniqueQuestions.forEach((item, index) => { item.id = `question-${index + 1}`; });

  const objective = positiveConfirmed.filter((item) => item.category === "Project objective").map((item) => item.statement);
  const summary = objective[0] || positiveConfirmed.find((item) => item.isDeliverable)?.statement || "To be confirmed";
  const unresolvedText = [
    ...unclear.map((item) => `Unclear — “${item.evidence}”: ${item.rationale}`),
    ...confirmed.filter((item) => item.polarity === "conditional").map((item) => `Conditional — “${item.evidence}”: ${item.rationale}`),
    ...missingDecisions.map((item) => `Missing — ${item.field}: ${item.explanation}`)
  ];

  const brief = {
    projectObjective: summary,
    confirmedScope: [
      ...positiveConfirmed.filter((item) => ["Deliverable", "Feature", "Other"].includes(item.category)).map((item) => item.statement),
      ...confirmed.filter((item) => item.polarity === "negative" && item.category === "Feature").map((item) => `Excluded / prohibited: ${item.evidence}`)
    ],
    designAndExperience: fieldValue(positiveConfirmed.filter((item) => item.category === "Design").map((item) => item.statement)),
    timelineAndConstraints: fieldValue(positiveConfirmed.filter((item) => ["Timeline", "Constraint"].includes(item.category)).map((item) => item.statement).concat(confirmed.filter((item) => item.polarity === "negative").map((item) => `Excluded / prohibited: ${item.statement}`))),
    responsibilities: fieldValue(positiveConfirmed.filter((item) => item.category === "Responsibility").map((item) => item.statement)),
    acceptanceCriteria: fieldValue(positiveConfirmed.filter((item) => item.category === "Acceptance").map((item) => item.statement)),
    unresolvedDecisions: unresolvedText.length ? unresolvedText : ["No unresolved decisions were identified by the current analysis. Review the original request before agreeing scope."]
  };

  return {
    originalRequest: source,
    mode: analysis.mode || "rules",
    generatedAt: new Date().toISOString(),
    requirements,
    missingDecisions,
    brief,
    checklist: {
      confirmedDeliverables,
      clarificationTasks: [...unresolvedFromRequirements, ...unresolvedFromMissing]
    },
    questions: uniqueQuestions,
    integrity,
    readiness: deriveBuildReadiness(source),
    verificationMatrix: deriveVerificationMatrix(requirements, source),
    counts: {
      confirmed: confirmed.length,
      unclear: unclear.length,
      missing: missingDecisions.filter((item) => !item.notApplicable).length,
      deliverables: confirmedDeliverables.length,
      questions: uniqueQuestions.length
    }
  };
}

export function isEvidenceValid(source, item) {
  if (!item || typeof item.evidence !== "string" || !item.evidence.length) return false;
  return item.start >= 0 && item.end <= source.length && source.slice(item.start, item.end) === item.evidence && item.end === item.start + item.evidence.length;
}

export function getDemoRequest() {
  return "Build a modern website for my clothing business quickly. It should have product pages and an admin panel. I need it launched next month.";
}
