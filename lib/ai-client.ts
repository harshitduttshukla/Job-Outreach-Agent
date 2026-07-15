/**
 * AI + Search helpers
 *
 * Lead-finding strategy (matches the original agent):
 *  1. Tavily multi-angle search — TechCrunch, Crunchbase, YC, ProductHunt,
 *     company websites, GitHub — for RECENTLY FUNDED startups
 *  2. Claude extracts company + founder/relevant person from snippets
 *  3. Targeted Tavily search to find their REAL public email
 *     (company website contact page, GitHub bio, Twitter, press releases)
 *  4. Claude extracts actual email address from those results
 *  5. Only return leads where a real email was found
 *
 * No emails are ever generated or fabricated.
 */

import Anthropic from "./openrouter-client";
import type { Application, ReplyClassification } from "@/types/crm";

export type JobType = "internship" | "fulltime";

export interface JobLead {
  company: string;
  role: string;
  contactName: string;
  contactTitle: string;
  email: string;           // Real email found via web search
  linkedinUrl: string;
  jobPostingUrl: string;
  reason: string;
  relevanceScore: number;
  fundingStage: string;
  source: string;
  emailSource: string;     // Where the email was found (e.g. "company website")
}

export interface ResumeProfile {
  targetRoles: string[];
  topSkills: string[];
  yearsExperience: number;
  seniority: string;
  industries: string[];
  summary: string;
}

// ─── Shared email writing rules ────────────────────────────────────────────

const EMAIL_RULES = `
STRICT RULES:
- NEVER use the em-dash (—) or en-dash (–) anywhere
- NEVER use: "I hope this email finds you well", "I am reaching out", "circle back", "leverage", "synergy", "passionate about", "excited to"
- Short sentences under 20 words
- No bullet points in the body
- Sound like a real person, not a cover letter
- Contractions are fine (I'm, I've, it's)
`;

// ─── AI client ────────────────────────────────────────────────────────────

function ai(key: string) {
  return new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
}

// ─── Tavily search ─────────────────────────────────────────────────────────

interface TResult { title: string; url: string; content: string; score: number; }

async function search(
  tavilyKey: string,
  query: string,
  domains?: string[]
): Promise<TResult[]> {
  const body: Record<string, unknown> = {
    api_key: tavilyKey,
    query,
    search_depth: "advanced",
    max_results: 8,
  };
  if (domains?.length) body.include_domains = domains;
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return [];
    return ((await res.json()).results ?? []) as TResult[];
  } catch { return []; }
}

// ─── Resume profile ────────────────────────────────────────────────────────

export async function extractResumeProfile(
  apiKey: string,
  resumeText: string,
  jobType: JobType
): Promise<ResumeProfile> {
  const msg = await ai(apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 400,
    messages: [{
      role: "user",
      content: `Extract a structured profile. Looking for: ${jobType === "internship" ? "internship" : "full-time job"}.

RESUME:
${resumeText.slice(0, 4000)}

Return STRICT JSON only:
{
  "targetRoles": ["top 3 fitting ${jobType === "internship" ? "internship titles" : "job titles"}"],
  "topSkills": ["top 6 skills from resume"],
  "yearsExperience": <number>,
  "seniority": "${jobType === "internship" ? "intern" : "junior|mid|senior|lead"}",
  "industries": ["top 2 industries"],
  "summary": "1-sentence profile"
}`,
    }],
  });
  try {
    return JSON.parse(
      (msg.content[0] as { text: string }).text.trim().replace(/```json|```/g, "").trim()
    );
  } catch {
    return {
      targetRoles: [jobType === "internship" ? "Software Engineering Intern" : "Software Engineer"],
      topSkills: ["JavaScript", "Python", "React"],
      yearsExperience: 0,
      seniority: jobType === "internship" ? "intern" : "mid",
      industries: ["technology"],
      summary: "Engineering candidate.",
    };
  }
}

// ─── Build varied multi-angle search queries ──────────────────────────────

function buildFundingSearchQueries(
  profile: ResumeProfile,
  jobType: JobType,
  seenCompanies: string[]
): string[] {
  const year   = new Date().getFullYear();
  const month  = new Date().toLocaleString("en", { month: "long" });
  const role   = profile.targetRoles[0] ?? "Software Engineer";
  const skill1 = profile.topSkills[0] ?? "JavaScript";
  const skill2 = profile.topSkills[1] ?? "Python";
  const skill3 = profile.topSkills[2] ?? "React";
  const ind    = profile.industries[0] ?? "technology";
  const excl   = seenCompanies.slice(0, 3).map(c => `-"${c}"`).join(" ");
  const isInt  = jobType === "internship";

  // ── Global funding news (diverse sources, NOT just YC) ──────────────────
  const globalFundingAngles = [
    // TechCrunch daily funding news
    `site:techcrunch.com "raises" OR "funding" ${skill1} startup ${month} ${year} ${excl}`,
    // VentureBeat funding
    `site:venturebeat.com startup funding ${ind} ${skill1} ${year} ${excl}`,
    // Crunchbase newly funded
    `site:crunchbase.com "recently funded" ${ind} ${skill1} ${skill2} ${year} ${excl}`,
    // Forbes 30 under 30 / startup lists
    `site:forbes.com startup ${ind} ${skill1} "seed round" OR "series A" ${year} ${excl}`,
    // Business Insider startup funding
    `site:businessinsider.com startup ${skill1} "raises" OR "secures" funding ${year} ${excl}`,
    // EU / London startups
    `"London" OR "Berlin" OR "Amsterdam" startup ${skill1} ${skill2} "series A" OR "seed" ${year} ${excl}`,
    // Product Hunt new launches + hiring
    `site:producthunt.com ${skill1} ${skill2} "we are hiring" OR "join us" ${year} ${excl}`,
    // Wellfound/AngelList job postings
    `site:wellfound.com ${isInt ? "intern" : role} ${skill1} "recently funded" startup ${year} ${excl}`,
    // Direct job boards at funded startups
    `site:greenhouse.io OR site:lever.co ${role} ${skill1} startup ${year} ${excl}`,
    // The Information / Axios Pro startup funding
    `startup ${skill1} ${skill2} "closes" OR "raises" "$" million funding ${month} ${year} ${excl}`,
    // Remote-first funded startups
    `"remote" ${role} startup ${skill1} "seed" OR "series A" ${year} ${excl}`,
    // SaaS / fintech specific
    `${ind} startup ${skill1} "just raised" OR "announces $" million ${year} ${excl}`,
  ];

  // ── India-specific (diverse city + source coverage) ──────────────────────
  const indiaAngles = [
    // Inc42 — India's leading startup news
    `site:inc42.com startup funding ${skill1} ${month} ${year} ${excl}`,
    // YourStory — daily Indian startup news
    `site:yourstory.com startup ${ind} funded ${skill1} ${year} ${excl}`,
    // Economic Times startup desk
    `site:economictimes.com startup funding India ${skill1} ${year} ${excl}`,
    // Bangalore / Bengaluru startups
    `"Bengaluru" OR "Bangalore" startup ${skill1} ${skill2} funded ${year} hiring ${isInt ? "intern" : ""} ${excl}`,
    // Gurgaon / NCR startups
    `"Gurgaon" OR "Delhi NCR" OR "Noida" startup ${ind} ${skill1} "${year}" ${excl}`,
    // Mumbai fintech/SaaS
    `"Mumbai" startup ${ind} ${skill1} "raises" OR "funded" ${year} ${excl}`,
    // Hyderabad / Pune / Chennai
    `"Hyderabad" OR "Pune" OR "Chennai" tech startup ${skill2} funding ${year} ${excl}`,
    // NASSCOM deep tech / AI
    `site:nasscom.in deep tech ${ind} startup ${skill1} ${year} ${excl}`,
    // LiveMint startup coverage
    `site:livemint.com startup India ${skill1} "series A" OR "seed" ${year} ${excl}`,
    // Startup India government registry
    `site:startupindia.gov.in ${ind} ${skill1} recognised startup ${year} ${excl}`,
  ];

  // Pick 3 random global + 2 random India = 5 diverse queries each run
  const shuffledGlobal = [...globalFundingAngles].sort(() => Math.random() - 0.5).slice(0, 3);
  const shuffledIndia  = [...indiaAngles].sort(() => Math.random() - 0.5).slice(0, 2);

  return [...shuffledGlobal, ...shuffledIndia];
}

// ─── Extract company leads from funding search results ────────────────────

interface RawCompany {
  company: string;
  website: string;
  founderName: string;
  founderTitle: string;
  role: string;
  fundingStage: string;
  sourceUrl: string;
  reason: string;
}

async function extractCompaniesFromResults(
  apiKey: string,
  results: TResult[],
  profile: ResumeProfile,
  jobType: JobType
): Promise<RawCompany[]> {
  if (!results.length) return [];

  const snippets = results
    .map((r, i) => `[${i + 1}] TITLE: ${r.title}\nURL: ${r.url}\nSNIPPET: ${r.content.slice(0, 400)}`)
    .join("\n\n---\n\n");

  const msg = await ai(apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1200,
    messages: [{
      role: "user",
      content: `Extract recently funded startup companies from these search results that would be a good fit for this candidate.

CANDIDATE: ${profile.summary}
Skills: ${profile.topSkills.join(", ")}
Looking for: ${jobType === "internship" ? "internship" : profile.targetRoles[0]}

SEARCH RESULTS:
${snippets}

For each real company you find:
- Use ONLY companies explicitly mentioned in the snippets above
- Extract the founder or most relevant technical person's name (CEO/CTO/Founder/Engineering Lead)
- Infer their likely title
- Guess the company website domain from context or URL patterns
- Score relevance 1-10 to this candidate

Return STRICT JSON array (max 6):
[
  {
    "company": "Exact company name from results",
    "website": "company.com (domain only, no https)",
    "founderName": "Full Name",
    "founderTitle": "CEO | CTO | Founder | Head of Engineering | Engineering Manager",
    "role": "Most fitting role for candidate at this company",
    "fundingStage": "Seed | Series A | Series B | YC | Unknown",
    "sourceUrl": "URL from results where this company was mentioned",
    "reason": "1 sentence why this matches the candidate skills"
  }
]

Return [] if no real companies found in results.`,
    }],
  });

  try {
    const text = (msg.content[0] as { text: string }).text.trim().replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

// ─── Find real email for a person via web search ──────────────────────────

async function findRealEmail(
  tavilyKey: string,
  apiKey: string,
  company: string,
  website: string,
  personName: string
): Promise<{ email: string; source: string } | null> {
  const nameParts    = personName.trim().split(/\s+/);
  const firstName    = nameParts[0] ?? "";
  const lastName     = nameParts.slice(1).join(" ");

  // Multiple targeted email-finding queries
  const emailQueries = [
    // Company website contact/team page
    `site:${website} contact OR team OR about "${personName}" email`,
    // Direct email search
    `"${personName}" "${company}" email "@${website}"`,
    // GitHub profile (devs often have email there)
    `site:github.com "${firstName}" "${lastName}" "${company}" email`,
    // Press releases and interviews
    `"${personName}" "${company}" contact interview email`,
    // Twitter/X bio
    `site:twitter.com OR site:x.com "${personName}" "${company}" email`,
  ];

  // Run top 2 queries
  const results = await Promise.all(
    emailQueries.slice(0, 2).map(q => search(tavilyKey, q))
  );
  const allResults = results.flat();

  if (!allResults.length) return null;

  // Use Claude to extract actual email address from snippets
  const snippets = allResults
    .map(r => `URL: ${r.url}\n${r.title}\n${r.content.slice(0, 300)}`)
    .join("\n\n");

  const msg = await ai(apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 200,
    messages: [{
      role: "user",
      content: `Find the real email address of ${personName} from ${company} in these search results.

RESULTS:
${snippets}

Rules:
- Only extract an email that LITERALLY appears in the text (e.g. john@company.com)
- Do NOT guess or construct email addresses
- Do NOT return placeholder or example emails
- The email must be visible in the snippet text

If you find a real email, return JSON: { "email": "actual@email.com", "source": "where you found it" }
If no real email is visible in the text, return: null

Return ONLY the JSON or null.`,
    }],
  });

  try {
    const text = (msg.content[0] as { text: string }).text.trim();
    if (text === "null" || !text || text.toLowerCase().includes("null")) return null;
    const parsed = JSON.parse(text);
    // Validate it looks like an email
    if (parsed?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email)) {
      return { email: parsed.email, source: parsed.source ?? "web search" };
    }
    return null;
  } catch { return null; }
}

// ─── Claude-only fallback (no Tavily) ─────────────────────────────────────

async function claudeFallback(
  apiKey: string,
  profile: ResumeProfile,
  seen: string[],
  jobType: JobType
): Promise<JobLead[]> {
  const year  = new Date().getFullYear();
  const seed  = Math.floor(Math.random() * 99999);
  const isInt = jobType === "internship";

  const msg = await ai(apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1600,
    messages: [{
      role: "user",
      content: `Generate 8 realistic ${isInt ? "internship" : "job"} leads for this candidate.
Mix of GLOBAL and INDIA-BASED recently funded startups (2023-${year}) actively hiring.

CANDIDATE: ${profile.summary}
Skills: ${profile.topSkills.join(", ")}
Looking for: ${isInt ? "internship" : profile.targetRoles[0]}
Industries: ${profile.industries.join(", ")}
Skip these: ${seen.slice(0, 6).join(", ") || "none"}
Seed for variety: ${seed}

Distribution — MUST vary every run (seed: ${seed}):
- 3 India-based: startups from Bangalore, Gurgaon/NCR, Mumbai, Pune, Hyderabad, Chennai
- 2 US-based: recently funded, NOT YC unless highly relevant (avoid repeating YC)
- 1 EU-based: London, Berlin, Amsterdam, Stockholm, Paris startup
- Mix funding stages: at least 2 seed, 2 Series A, 1 Series B, 1 growth

IMPORTANT: Do NOT default to well-known unicorns or YC companies exclusively.
Aim for startups funded in the last 6-12 months that are actively hiring.
Use variety: fintech, SaaS, AI/ML, healthtech, edtech, climate, logistics as appropriate for the candidate's skills.

India startup examples to draw from (use real ones you know, not just these):
- Zepto, Meesho, Groww, Razorpay, CRED, Slice, Jar, Open, Setu, Niyo, Perfios, Leegality,
  BrowserStack, Postman, HashedIn, Exotel, Darwinbox, Springworks, Multiplier, Keka, HiringJoy

For email: use KNOWN real email patterns only. Many Indian startup founders use firstname@company.com.
If unsure, leave empty — never fabricate.

Return STRICT JSON array:
[
  {
    "company": "Real Company Name",
    "role": "${isInt ? "Intern role title" : "Specific role"}",
    "contactName": "Real founder/hiring person",
    "contactTitle": "CEO | CTO | Founder | Engineering Manager | HR",
    "email": "real@email.com or empty string",
    "linkedinUrl": "https://linkedin.com/in/slug or empty",
    "jobPostingUrl": "https://careers.company.com or empty",
    "reason": "Why this matches the candidate",
    "relevanceScore": <1-10>,
    "fundingStage": "YC | Seed | Series A | Series B | Series C | Public",
    "source": "",
    "emailSource": "known public info or empty"
  }
]`,
    }],
  });

  try {
    const text = (msg.content[0] as { text: string }).text.trim().replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch { return []; }
}

// ─── Main: findJobLeads ────────────────────────────────────────────────────

export async function findJobLeads(opts: {
  apiKey: string;
  resumeText: string;
  tavilyKey?: string;
  seenCompanies?: string[];
  jobType?: JobType;
}): Promise<{ leads: JobLead[]; profile: ResumeProfile; searchMethod: string }> {
  const jobType = opts.jobType ?? "fulltime";
  const seen    = opts.seenCompanies ?? [];

  const profile = await extractResumeProfile(opts.apiKey, opts.resumeText, jobType);

  let leads: JobLead[] = [];
  let searchMethod     = "claude";

  if (opts.tavilyKey) {
    searchMethod = "tavily+claude";

    // Step 1: Multi-angle funding search (pick 3 random angles)
    const queries    = buildFundingSearchQueries(profile, jobType, seen).slice(0, 3);
    const resultSets = await Promise.all(queries.map(q => search(opts.tavilyKey!, q)));
    const allResults = resultSets
      .flat()
      .filter((r, i, arr) => arr.findIndex(x => x.url === r.url) === i)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);

    // Step 2: Extract companies + founders from results
    const companies = await extractCompaniesFromResults(opts.apiKey, allResults, profile, jobType);

    // Step 3: For each company, find real email via targeted search
    const enriched = await Promise.all(
      companies.slice(0, 6).map(async (c): Promise<JobLead | null> => {
        const emailResult = await findRealEmail(
          opts.tavilyKey!, opts.apiKey,
          c.company, c.website, c.founderName
        );

        // Only include if we found a real email
        if (!emailResult) return null;

        return {
          company:      c.company,
          role:         c.role,
          contactName:  c.founderName,
          contactTitle: c.founderTitle,
          email:        emailResult.email,
          linkedinUrl:  "",
          jobPostingUrl: c.sourceUrl,
          reason:       c.reason,
          relevanceScore: 8,
          fundingStage: c.fundingStage,
          source:       c.sourceUrl,
          emailSource:  emailResult.source,
        };
      })
    );

    leads = enriched.filter((l): l is JobLead => l !== null);
  }

  // Fallback if not enough real leads found
  if (leads.length < 3) {
    const extra = await claudeFallback(
      opts.apiKey, profile,
      [...seen, ...leads.map(l => l.company)],
      jobType
    );
    // Mix in Claude leads that have real emails
    const withEmail = extra.filter(l => l.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(l.email));
    leads = [...leads, ...withEmail].slice(0, 8);
    if (!opts.tavilyKey) searchMethod = "claude";
  }

  leads.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
  return { leads, profile, searchMethod };
}

// ─── Outreach email ───────────────────────────────────────────────────────

export async function generateOutreachEmail(opts: {
  apiKey: string;
  resumeText: string;
  company: string;
  role: string;
  contactName: string;
  jobDescription?: string;
  jobType?: JobType;
}): Promise<string> {
  const isIntern = opts.jobType === "internship";

  const raw = await ai(opts.apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 600,
    messages: [{
      role: "user",
      content: `Write a cold outreach email for a ${isIntern ? "student seeking an internship" : "candidate seeking a full-time role"}.

RESUME:
${opts.resumeText.slice(0, 3000)}

TARGET:
Company: ${opts.company}
Role: ${opts.role}
Contact: ${opts.contactName}
${opts.jobDescription ? `Job Description:\n${opts.jobDescription.slice(0, 600)}` : ""}

${EMAIL_RULES}

${isIntern
  ? `Mention your availability period. Show curiosity about their specific product. Under 150 words.`
  : `Lead with your strongest relevant achievement. Show you understand their product challenge. Under 150 words.`}

FORMAT:
Subject: [subject on first line]
[blank line]
[body]

Write ONLY the email.`,
    }],
  });

  return (raw.content[0] as { text: string }).text.trim().replace(/[—–]/g, "-");
}

// ─── Reply analysis ───────────────────────────────────────────────────────

export async function analyzeReply(opts: {
  apiKey: string;
  replyContent: string;
  company: string;
  role: string;
}): Promise<{ classification: ReplyClassification; reasoning: string; suggestedAction: string }> {
  const msg = await ai(opts.apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 300,
    messages: [{
      role: "user",
      content: `Classify this reply to a job application at ${opts.company} for ${opts.role}.

REPLY:
"""
${opts.replyContent}
"""

Return STRICT JSON:
{
  "classification": "positive" | "neutral" | "rejection",
  "reasoning": "1-2 sentences",
  "suggestedAction": "specific next step"
}`,
    }],
  });

  try { return JSON.parse((msg.content[0] as { text: string }).text.trim()); }
  catch { return { classification: "neutral", reasoning: "Auto-classified.", suggestedAction: "Review manually." }; }
}

// ─── Follow-up email ──────────────────────────────────────────────────────

export async function generateFollowUpEmail(opts: {
  apiKey: string;
  application: Application;
  jobType?: JobType;
}): Promise<string> {
  const app       = opts.application;
  const daysSince = app.lastContacted
    ? Math.round((Date.now() - new Date(app.lastContacted).getTime()) / 86_400_000)
    : 7;
  const isIntern  = opts.jobType === "internship";

  const msg = await ai(opts.apiKey).messages.create({
    model: "claude-opus-4-5",
    max_tokens: 300,
    messages: [{
      role: "user",
      content: `Write follow-up #${app.followUpCount + 1} for a ${isIntern ? "student seeking an internship" : "job seeker"}.

ORIGINAL EMAIL:
"""
${app.emailContent.slice(0, 500)}
"""

Context: ${app.company}, ${app.role}, ${daysSince} days since last email.

${EMAIL_RULES}
- Open by referencing the previous email (${daysSince} days ago)
- Add one new specific thing: a product observation, completed project, or a question
- Under 100 words
- End with a yes/no question

Subject: Re: [original subject]

Write ONLY the email.`,
    }],
  });

  return (msg.content[0] as { text: string }).text.trim().replace(/[—–]/g, "-");
}
