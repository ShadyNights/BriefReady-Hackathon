/**
 * Deterministic implementation-readiness review.
 * This module surfaces technical decisions that a request does or does not state.
 * It does not infer a solution architecture, certify security, or estimate cost/time.
 */

const DIGITAL_CONTEXT = /\b(?:website|web\s+app(?:lication)?|mobile\s+app(?:lication)?|software|application|app|platform|portal|dashboard|api|backend|frontend|system|saas|automation|chatbot|ai|artificial intelligence|llm|large language model|machine learning|ml model)\b/i;
const AI_CONTEXT = /\b(?:ai|artificial intelligence|llm|large language model|machine learning|ml model|chatbot|copilot|agentic|generative ai|recommendation model|classification model)\b/i;
const NAMED_TECHNOLOGY = "(?:next\\.?js|react(?:\\s+native)?|vue(?:\\.js)?|angular|svelte|flutter|swift|kotlin|java|python|typescript|javascript|node\\.?js|django|fastapi|spring(?:\\s+boot)?|asp\\.net|laravel|ruby\\s+on\\s+rails|golang|rust|postgres(?:ql)?|mysql|mongodb|firebase|supabase)";

const DIMENSIONS = [
  {
    id: "architecture-platform",
    label: "Architecture and platform",
    priority: "High",
    applicable: DIGITAL_CONTEXT,
    strong: new RegExp(`\\b(?:(?:must\\s+use|use|built\\s+with|build\\s+with|develop(?:ed)?\\s+(?:in|with)|implemented\\s+using)\\s+${NAMED_TECHNOLOGY}|ios|android|browser[ -]?based|native\\s+app|(?:framework|runtime|language|platform|architecture)\\s*(?:is|:)\\s*${NAMED_TECHNOLOGY})\\b`, "i"),
    weak: /\b(?:website|web\s+app(?:lication)?|mobile\s+app(?:lication)?|software|application|app|platform|portal|dashboard|api|backend|frontend|system|saas|automation|technology|tech\s+stack|architecture|framework|runtime|language)\b/i,
    question: "Which platform, runtime, framework or architectural constraints must the implementation follow?",
    impactAreas: ["Architecture", "Dependencies", "Cost"]
  },
  {
    id: "security-access",
    label: "Security and access control",
    priority: "High",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:multi[ -]?factor|mfa|oauth\s*2?|openid|sso|rbac|role[ -]?based access|permission matrix|access control|encrypt(?:ed|ion)?\s+(?:at rest|in transit)|security test(?:ing)?|penetration test(?:ing)?|vulnerability scan(?:ning)?|security audit|jwt|tls\s*1\.[23])\b/i,
    weak: /\b(?:security|secure|login|log[ -]?in|authentication|authori[sz]ation|user roles?|permissions?|access|password|account|admin)\b/i,
    question: "What authentication, authorisation, roles, permissions and security controls are required?",
    impactAreas: ["Security and privacy", "Architecture", "Compliance review"]
  },
  {
    id: "data-privacy-lifecycle",
    label: "Data privacy and lifecycle",
    priority: "High",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:data retention\s+(?:of\s+)?\d+|retain(?:s|ed)?\s+(?:[a-z]+\s+){0,3}for\s+\d+|delete\s+(?:all\s+)?(?:personal|user|customer|patient)?\s*data|purge\s+data|data residency|data localisation|data localization|encrypt(?:ed|ion)?\s+(?:at rest|in transit)|consent management|privacy notice|data export|right to erasure|backup retention)\b/i,
    weak: /\b(?:personal data|patient data|customer data|user data|sensitive data|privacy|gdpr|dpdp|data storage|store data|collect data|data processing|retention|backup|delete data)\b/i,
    question: "What data will be collected or stored, where will it be processed, who can access it, and how long will it be retained?",
    impactAreas: ["Security and privacy", "Compliance review", "Operations"]
  },
  {
    id: "integrations-dependencies",
    label: "Integrations and external dependencies",
    priority: "High",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:(?:stripe|razorpay|paypal|shopify|salesforce|hubspot|slack|google\s+workspace|microsoft\s+365|whatsapp|twilio|msg91)|webhook|rest\s+api|graphql|oauth\s+integration|sync\s+with)\b/i,
    weak: /\b(?:integrat(?:e|ion|ions)|third[ -]?party|external service|api|webhook|payment gateway|data source|import|export|synchroni[sz]e|sync)\b/i,
    question: "Which external services, APIs or data sources must connect, and who provides access and credentials?",
    impactAreas: ["Architecture", "Security and privacy", "Dependencies"]
  },
  {
    id: "performance-scale",
    label: "Performance and scalability",
    priority: "Medium",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:p\d{2}\s*(?:latency|response)?\s*(?:under|below|less than|≤)\s*\d+\s*ms|\d+\s*(?:requests?|transactions?|users?)\s*(?:per|\/)?\s*(?:second|minute|hour)|response time\s*(?:under|below|less than)\s*\d+\s*ms|load time\s*(?:under|below|less than)\s*\d+\s*(?:ms|seconds?)|concurrent users?\s*[:=]?\s*\d+)\b/i,
    weak: /\b(?:fast|quick|high performance|scalable|scale|high traffic|low latency|responsive performance|load time|response time|concurrent users|throughput|loads?\s+(?:quickly|fast|slowly))\b/i,
    question: "What measurable response-time, throughput, traffic or concurrency targets must the product meet?",
    impactAreas: ["Quality", "Architecture", "Cost"]
  },
  {
    id: "reliability-recovery",
    label: "Reliability and recovery",
    priority: "Medium",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:\d+(?:\.\d+)?\s*%\s*uptime|availability\s*(?:of\s*)?\d+(?:\.\d+)?\s*%|recovery time objective|rto|recovery point objective|rpo|disaster recovery plan|backup frequency|restore test|failover|redundant deployment)\b/i,
    weak: /\b(?:uptime|availability|reliable|reliability|backup|restore|recovery|disaster recovery|failover|redundancy|fault tolerant)\b/i,
    question: "What availability target, backup frequency, recovery expectation and outage handling are required?",
    impactAreas: ["Operations", "Quality", "Cost"]
  },
  {
    id: "deployment-operations",
    label: "Deployment and operations",
    priority: "Medium",
    applicable: DIGITAL_CONTEXT,
    strong: /\b(?:deploy(?:ed|ment)?\s+(?:to|on|using)\s+(?:vercel|aws|azure|gcp|cloudflare|render|fly\.io|railway|netlify|digitalocean)|production environment|staging environment|ci\/cd|continuous integration|continuous deployment|monitoring dashboard|alerting rules|on[ -]?call|maintenance window)\b/i,
    weak: /\b(?:deploy(?:ment)?|hosting|hosted|domain|production|staging|monitoring|logging|alerts?|maintenance|support|handover|operations)\b/i,
    question: "Where will the solution be hosted, who will deploy and operate it, and what support or monitoring is expected?",
    impactAreas: ["Operations", "Dependencies", "Responsibilities"]
  },
  {
    id: "verification-acceptance",
    label: "Testing and acceptance",
    priority: "High",
    applicable: /\b(?:project|deliverable|report|website|web\s+app|mobile\s+app|application|software)\b/i,
    strong: /\b(?:acceptance criteria|definition of done|test cases?|unit tests?|integration tests?|end[ -]?to[ -]?end tests?|uat|user acceptance testing|performance tests?|security tests?|accessibility tests?|(?:all|automated|regression) tests? must pass|approved when)\b/i,
    weak: /\b(?:test(?:ing)?|quality assurance|qa|review|approval|complete|done|success criteria|acceptance)\b/i,
    question: "What tests and objectively verifiable acceptance criteria will determine that the work is complete?",
    impactAreas: ["Quality", "Acceptance", "Schedule"]
  },
  {
    id: "accessibility-inclusive-ux",
    label: "Accessibility and inclusive experience",
    priority: "Medium",
    applicable: /\b(?:website|web\s+app|mobile\s+app|software|application|app|platform|portal|dashboard|interface|ui|ux|chatbot|ai)\b/i,
    strong: /\b(?:wcag\s*2\.[12](?:\s*(?:level\s*)?(?:a|aa|aaa))?|keyboard[ -]?only navigation|screen reader support|aria labels?|minimum contrast ratio|accessible name|captions? for video|reduced motion support)\b/i,
    weak: /\b(?:accessib(?:le|ility)|inclusive|usability|user[ -]?friendly|intuitive|responsive design|screen reader|keyboard navigation|contrast)\b/i,
    question: "Are there accessibility standards, keyboard or screen-reader requirements, language needs or device constraints to meet?",
    impactAreas: ["UX and accessibility", "Quality", "Acceptance"]
  },
  {
    id: "ai-governance",
    label: "AI behaviour and human oversight",
    priority: "High",
    applicable: AI_CONTEXT,
    strong: /\b(?:human review|human approval|human[ -]in[ -]the[ -]loop|model evaluation|red[ -]?team|prompt injection|source[ -]grounded answers?|source citations?|confidence threshold|model monitoring|bias evaluation|appeal process|fallback behaviour)\b/i,
    weak: /\b(?:ai|artificial intelligence|llm|large language model|machine learning|ml model|chatbot|copilot|agentic|generative ai|recommendation model|classification model)\b/i,
    question: "What must the AI be allowed to do, when is human approval required, and how will its quality and failure modes be evaluated?",
    impactAreas: ["Quality", "Security and privacy", "Compliance review"]
  }
];

function collectMatches(source, regex, limit = 3) {
  const flags = [...new Set(`${regex.flags.replace(/[gy]/g, "")}g`)].join("");
  const matcher = new RegExp(regex.source, flags);
  const matches = [];
  let match;
  while ((match = matcher.exec(source)) && matches.length < limit) {
    if (!match[0]) { matcher.lastIndex += 1; continue; }
    matches.push({ quote: match[0], start: match.index, end: match.index + match[0].length });
  }
  return matches;
}

function countBy(items, state) {
  return items.filter((item) => item.state === state).length;
}

export function deriveBuildReadiness(source) {
  const text = typeof source === "string" ? source : "";
  const dimensions = DIMENSIONS.map((rule) => {
    const applies = rule.applicable.test(text);
    if (!applies) {
      return {
        id: rule.id,
        label: rule.label,
        priority: rule.priority,
        state: "Not applicable",
        explanation: "The request does not identify a digital product or AI system that makes this technical review dimension applicable. Reassess if the project scope changes.",
        question: rule.question,
        evidence: [],
        impactAreas: rule.impactAreas
      };
    }

    const strongEvidence = collectMatches(text, rule.strong);
    const weakEvidence = collectMatches(text, rule.weak);
    const evidence = strongEvidence.length ? strongEvidence : weakEvidence;
    const state = strongEvidence.length ? "Addressed in request" : weakEvidence.length ? "Needs clarification" : "Not mentioned";
    const explanation = state === "Addressed in request"
      ? "The request includes a concrete signal for this area. This is evidence of a stated decision, not proof that the complete technical design or control set is sufficient."
      : state === "Needs clarification"
        ? "The request mentions this area but does not establish enough detail to implement or verify it without clarification."
        : "No source wording was found for this area. It may still be out of scope; ask the client only if it is relevant to the intended solution.";

    return {
      id: rule.id,
      label: rule.label,
      priority: rule.priority,
      state,
      explanation,
      question: rule.question,
      evidence,
      impactAreas: rule.impactAreas
    };
  });

  return {
    dimensions,
    summary: {
      addressed: countBy(dimensions, "Addressed in request"),
      needsClarification: countBy(dimensions, "Needs clarification"),
      notMentioned: countBy(dimensions, "Not mentioned"),
      notApplicable: countBy(dimensions, "Not applicable"),
      highPriorityOpen: dimensions.filter((item) => item.priority === "High" && ["Needs clarification", "Not mentioned"].includes(item.state)).length
    },
    disclaimer: "Build Readiness Radar is a deterministic review aid. It does not certify technical feasibility, security, legal compliance or production readiness and does not replace engineering review."
  };
}
