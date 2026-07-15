import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@/lib/openrouter-client";
import type { Professor } from "@/types/crm";

// ─── Email extractor (handles all Indian college obfuscation) ──────────────

function extractAllEmails(text: string): string[] {
  const r = new Set<string>();
  text.replace(
    /([a-zA-Z0-9._%+\-]{2,})\s+AT\s+([a-zA-Z0-9]+(?:\s+dot\s+[a-zA-Z0-9]+)+)/g,
    (_, u: string, d: string) => { r.add(`${u}@${d.replace(/\s+dot\s+/gi, ".")}`); return ""; }
  );
  const clean = text
    .replace(/\s*\[at\]\s*/gi, "@").replace(/\s*\[AT\]\s*/g, "@")
    .replace(/\s*\(at\)\s*/gi, "@").replace(/\s*_at_\s*/gi, "@")
    .replace(/\s*\{at\}\s*/gi, "@").replace(/&#64;/g, "@").replace(/%40/g, "@")
    .replace(/\s*\[dot\]\s*/gi, ".").replace(/\s*\(dot\)\s*/gi, ".")
    .replace(/\s+dot\s+/gi, ".");
  (clean.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g) ?? []).forEach(e => r.add(e));
  (text.match(/mailto:([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/g) ?? [])
    .forEach(m => r.add(m.replace("mailto:", "")));
  const skip = ["noreply","no-reply","dagstuhl","w3c","calendar.google","sitemaps",
                "example","schema","support@","info@","admin@","webmaster","test@",
                "foo@","bar@","dblp@","ietf@","ieee.org@","acm.org@","sentry","cloudflare",
                "twitter","facebook","google","apple","microsoft","amazon"];
  return [...r].filter(e => !skip.some(s => e.toLowerCase().includes(s)));
}

// ─── Institution info ──────────────────────────────────────────────────────

interface InstInfo {
  domain: string;
  urlPattern: "tilde" | "users" | "none";
  deptPrefix: string;
}

// Known working faculty directory pages for manual lookup
const DEPT_DIRECTORY_URLS: Record<string, Record<string, string>> = {
  "iitb.ac.in": {
    default:    "https://www.iitb.ac.in/en/people/academic-and-research-staff",
    cse:        "https://www.cse.iitb.ac.in/people/faculty",
    ee:         "https://www.ee.iitb.ac.in/web/faculty",
    me:         "https://www.me.iitb.ac.in/en/faculty",
  },
  "iitd.ac.in": {
    default:    "https://home.iitd.ac.in/faculty.php",
    cse:        "https://www.cse.iitd.ac.in/index.php/faculty",
  },
  "iitm.ac.in": {
    default:    "https://www.iitm.ac.in/content/faculty",
    cse:        "https://www.cse.iitm.ac.in/faculty.php",
  },
  "iitk.ac.in": {
    default:    "https://www.iitk.ac.in/new/all-faculty",
    cse:        "https://www.cse.iitk.ac.in/pages/Faculty.html",
    ime:        "https://www.iitk.ac.in/ime/people/",
    me:         "https://www.iitk.ac.in/me/faculty",
    ee:         "https://www.iitk.ac.in/ee/faculty",
  },
  "iitkgp.ac.in": {
    default:    "https://www.iitkgp.ac.in/faculty",
    cse:        "https://cse.iitkgp.ac.in/faculty.html",
  },
  "iisc.ac.in": {
    default:    "https://iisc.ac.in/faculties/",
    csa:        "https://www.csa.iisc.ac.in/people/faculty/",
    ece:        "https://ece.iisc.ac.in/people/faculty/",
  },
  "iimb.ac.in": {
    default:    "https://www.iimb.ac.in/faculty",
  },
  "iima.ac.in": {
    default:    "https://www.iima.ac.in/faculty-research/faculty-directory",
  },
  "iimcal.ac.in": {
    default:    "https://www.iimcal.ac.in/faculty",
  },
  "iiit.ac.in": {
    default:    "https://www.iiit.ac.in/people/faculty/",
  },
};

function getFacultyDirectoryUrl(domain: string, department: string): string {
  const deptMap = DEPT_DIRECTORY_URLS[domain];
  if (!deptMap) return `https://www.${domain}/faculty`;
  const deptKey = department.toLowerCase()
    .replace(/department of /i, "")
    .replace(/industrial and management engineering/i, "ime")
    .replace(/computer science.*/i, "cse")
    .replace(/electrical engineering/i, "ee")
    .replace(/mechanical engineering/i, "me")
    .split(/[\s,]/)[0];
  return deptMap[deptKey] ?? deptMap.default ?? `https://www.${domain}/faculty`;
}

function getInstInfo(college: string): InstInfo {
  const c = college.toLowerCase().trim();
  const map: [string, InstInfo][] = [
    ["iit bombay",    { domain:"iitb.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iitb",          { domain:"iitb.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iit delhi",     { domain:"iitd.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iitd",          { domain:"iitd.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iit madras",    { domain:"iitm.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iitm",          { domain:"iitm.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iit kharagpur", { domain:"iitkgp.ac.in", urlPattern:"tilde", deptPrefix:"cse" }],
    ["iitkgp",        { domain:"iitkgp.ac.in", urlPattern:"tilde", deptPrefix:"cse" }],
    ["iit kanpur",    { domain:"iitk.ac.in",   urlPattern:"none",  deptPrefix:"cse" }],
    ["iitk",          { domain:"iitk.ac.in",   urlPattern:"none",  deptPrefix:"cse" }],
    ["iit roorkee",   { domain:"iitr.ac.in",   urlPattern:"tilde", deptPrefix:"cs"  }],
    ["iitr",          { domain:"iitr.ac.in",   urlPattern:"tilde", deptPrefix:"cs"  }],
    ["iit guwahati",  { domain:"iitg.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iitg",          { domain:"iitg.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["iisc",          { domain:"iisc.ac.in",   urlPattern:"tilde", deptPrefix:"csa" }],
    ["iisc bangalore",{ domain:"iisc.ac.in",   urlPattern:"tilde", deptPrefix:"csa" }],
    ["iim bangalore", { domain:"iimb.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iimb",          { domain:"iimb.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iim ahmedabad", { domain:"iima.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iima",          { domain:"iima.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iim calcutta",  { domain:"iimcal.ac.in", urlPattern:"none",  deptPrefix:""    }],
    ["iim lucknow",   { domain:"iiml.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iim kozhikode", { domain:"iimk.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iim indore",    { domain:"iimidr.ac.in", urlPattern:"none",  deptPrefix:""    }],
    ["iiit hyderabad",{ domain:"iiit.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iiit-h",        { domain:"iiit.ac.in",   urlPattern:"none",  deptPrefix:""    }],
    ["iiit delhi",    { domain:"iiitd.ac.in",  urlPattern:"none",  deptPrefix:""    }],
    ["bits pilani",   { domain:"bits-pilani.ac.in", urlPattern:"none", deptPrefix:""}],
    ["nit trichy",    { domain:"nitt.edu",     urlPattern:"tilde", deptPrefix:"cse" }],
    ["nit warangal",  { domain:"nitw.ac.in",   urlPattern:"tilde", deptPrefix:"cse" }],
    ["tifr",          { domain:"tifr.res.in",  urlPattern:"tilde", deptPrefix:""    }],
  ];
  for (const [k, info] of map) if (c.includes(k)) return info;
  const domain = c.replace(/\s+/g,"").replace(/[^a-z0-9.\-]/g,"") + ".ac.in";
  return { domain, urlPattern: "none", deptPrefix: "" };
}

// ─── Username variants ─────────────────────────────────────────────────────

function usernameVariants(name: string, hint?: string): string[] {
  const clean = name.replace(/^(Prof\.?|Dr\.?)\s*/i, "").trim().toLowerCase();
  const parts = clean.split(/\s+/);
  const first = parts[0] ?? ""; const last = parts[parts.length - 1] ?? "";
  const f = first[0] ?? ""; const mid = parts.length > 2 ? parts[1] : "";
  return [...new Set([
    hint, `${f}${last}`, last, first, `${first}${last}`,
    `${first}.${last}`, `${f}.${last}`, `${first}_${last}`,
    mid ? `${f}${mid[0]}${last}` : null,
  ].filter((v): v is string => typeof v === "string" && v.length > 1))];
}

// ─── HTTP scraper ──────────────────────────────────────────────────────────

async function httpScrape(urls: string[], domain: string): Promise<{email:string;source:string}|null> {
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const text   = await res.text();
      const emails = extractAllEmails(text);
      const best   = emails.find(e => e.includes(domain)) ?? emails.find(e => e.includes(".ac.in")) ?? emails[0];
      if (best) return { email: best, source: url };
    } catch { continue; }
  }
  return null;
}

// ─── DBLP ─────────────────────────────────────────────────────────────────

async function dblpEmail(name: string, domain: string): Promise<{email:string;source:string}|null> {
  try {
    const res  = await fetch(`https://dblp.org/search/author/api?q=${encodeURIComponent(name)}&h=3&format=json`, { signal: AbortSignal.timeout(5000) });
    const data = await res.json() as { result?: { hits?: { hit?: Array<{ info?: { url?: string } }> } } };
    const pid  = data.result?.hits?.hit?.[0]?.info?.url;
    if (!pid) return null;
    const page = await fetch(pid + ".html", { signal: AbortSignal.timeout(5000) });
    const html = await page.text();
    const hpMatch = html.match(/href="(https?:\/\/(?!dblp\.)[^"]{10,150})"/);
    if (!hpMatch) return null;
    const hp = await fetch(hpMatch[1], { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(5000) });
    const hpText = await hp.text();
    const emails = extractAllEmails(hpText);
    const best = emails.find(e => e.includes(domain)) ?? emails[0];
    if (best) return { email: best, source: `DBLP → ${hpMatch[1]}` };
  } catch { /* ignore */ }
  return null;
}

// ─── Tavily ────────────────────────────────────────────────────────────────

async function tavilySearch(apiKey: string, query: string): Promise<string> {
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, query, search_depth: "advanced", max_results: 7, include_raw_content: true }),
    });
    if (!res.ok) return "";
    const data = await res.json() as { results?: Array<{ raw_content?: string; content?: string }> };
    return (data.results ?? []).map(r => r.raw_content ?? r.content ?? "").join("\n");
  } catch { return ""; }
}

// ─── Main ──────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const { college, domains, abstract, resumeText, anthropicKey, tavilyKey } = await req.json() as {
    college: string; domains: string[]; abstract: string;
    resumeText?: string; anthropicKey: string; tavilyKey?: string;
  };

  if (!anthropicKey || !college || !domains?.length) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  const ai   = new Anthropic({ apiKey: anthropicKey });
  const inst = getInstInfo(college);

  // Step 1: Claude finds real professors
  const step1 = await ai.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 900,
    messages: [{
      role: "user",
      content: `List REAL professors at "${college}" working in ${domains.join(", ")}.
Domain: ${inst.domain}

For "username": predict their Unix login used in ~username personal page URLs.
For "profileUrl": leave EMPTY — do not guess URLs, they will be set to the department directory.

Return STRICT JSON (up to 5 professors):
[{
  "name": "Prof. Full Name",
  "department": "Exact department name",
  "username": "predicted_unix_username",
  "researchAreas": "Their known research topics"
}]`,
    }],
  });

  let rawProfs: Array<{ name: string; department: string; username: string; researchAreas: string }> = [];
  try {
    rawProfs = JSON.parse(
      (step1.content[0] as { text: string }).text.trim().replace(/```json|```/g, "").trim()
    );
  } catch { rawProfs = []; }

  if (!rawProfs.length) {
    return NextResponse.json({ professors: [], note: "No professors found for this college and domain." });
  }

  // Step 2: Find real email — never predict
  const professors: Professor[] = await Promise.all(
    rawProfs.map(async (prof): Promise<Professor> => {
      let email       = "";
      let emailSource = "";

      // Always use the correct department directory URL (never Claude-generated wrong URLs)
      const profileUrl = getFacultyDirectoryUrl(inst.domain, prof.department);

      // Layer A: ~username personal pages (works for IIT Delhi, IISc, etc.)
      if (inst.urlPattern === "tilde") {
        const variants = usernameVariants(prof.name, prof.username);
        const urls: string[] = [];
        for (const v of variants.slice(0, 6)) {
          const sub = inst.deptPrefix;
          const d   = inst.domain;
          const base = sub ? `${sub}.${d}` : d;
          urls.push(`https://www.${base}/~${v}/`, `https://${base}/~${v}/`);
        }
        const r = await httpScrape(urls, inst.domain);
        if (r) { email = r.email; emailSource = "personal page"; }
      }

      // Layer B: DBLP
      if (!email) {
        const r = await dblpEmail(prof.name, inst.domain);
        if (r) { email = r.email; emailSource = r.source; }
      }

      // Layer C: Tavily — broad search across all public sources
      if (!email && tavilyKey) {
        const name  = prof.name.replace(/^Prof\.?\s*/i, "").trim();
        const parts = name.toLowerCase().split(/\s+/);
        const first = parts[0] ?? "";
        const last  = parts[parts.length - 1] ?? "";
        const f     = first[0] ?? "";

        // Build username guesses for email-direct search
        const usernames = [
          `${f}${last}`, last, first, `${first}${last}`, `${first}.${last}`,
        ].filter(v => v.length > 1);
        const emailGuesses = usernames.map(u => `${u}@${inst.domain}`).join(" OR ");

        const searches = await Promise.all([
          // 1. Broad Google-style search for their email
          tavilySearch(tavilyKey, `"${name}" "${college}" email`),
          // 2. Direct email string search — most effective
          tavilySearch(tavilyKey, emailGuesses),
          // 3. College domain search with name
          tavilySearch(tavilyKey, `site:${inst.domain} "${last}" email`),
          // 4. ResearchGate (has emails on some profiles)
          tavilySearch(tavilyKey, `site:researchgate.net "${name}" "${college}"`),
          // 5. Google Scholar
          tavilySearch(tavilyKey, `site:scholar.google.com "${name}" "${college}"`),
          // 6. Published papers (ACM, IEEE, Springer often have emails)
          tavilySearch(tavilyKey, `"${name}" "@${inst.domain}" research paper`),
          // 7. Direct department page (Tavily renders JS)
          tavilySearch(tavilyKey, `${college} "${prof.department}" faculty "${last}" email`),
          // 8. Academia.edu / personal site
          tavilySearch(tavilyKey, `"${name}" professor "${inst.domain}" email contact`),
        ]);

        const allText = searches.join("\n");
        const emails  = extractAllEmails(allText);
        const best    = emails.find(e => e.includes(inst.domain))
                     ?? emails.find(e => e.includes(".ac.in"))
                     ?? emails.find(e => e.includes(".edu"))
                     ?? emails[0];
        if (best) { email = best; emailSource = "found via web search"; }
      }

      // Generate email draft
      const resumeSnippet = resumeText?.trim().slice(0, 600) ?? "";
      const draftMsg = await ai.messages.create({
        model: "claude-opus-4-5",
        max_tokens: 380,
        messages: [{
          role: "user",
          content: `Write a concise mentorship request email.

TO: ${prof.name}, ${prof.department}, ${college}
THEIR RESEARCH: ${prof.researchAreas}
PROJECT DOMAINS: ${domains.join(", ")}
PROJECT: ${abstract.slice(0, 200)}
${resumeSnippet ? `\nSTUDENT BACKGROUND:\n${resumeSnippet}` : ""}

Rules:
- Subject: "Subject: Research Mentorship Request - ${domains[0]}"
- 120-150 words, address by name
- Reference ONE specific aspect of their research
- If student background: mention ONE relevant skill/project
- No em-dash (—), no "I hope this finds you well"
- Mention resume and abstract are attached
- End: "Would you be open to a brief call?"

Write ONLY the email.`,
        }],
      });
      const emailContent = (draftMsg.content[0] as { text: string }).text.trim().replace(/[—–]/g, "-");

      return {
        name:          prof.name,
        college,
        department:    prof.department,
        email,
        researchAreas: prof.researchAreas,
        profileUrl,          // Always the correct department directory, never a wrong individual URL
        emailSource,
        emailContent,
        sent:          false,
      };
    })
  );

  const found    = professors.filter(p => p.email).length;
  const notFound = professors.length - found;

  let note: string | undefined;
  if (notFound > 0) {
    if (tavilyKey) {
      note = `${found}/${professors.length} emails found. The remaining ${notFound} professor emails are not publicly indexed online. Click "View faculty directory" on each card — the email is listed there. Paste it in the email field to enable sending.`;
    } else {
      note = `${found}/${professors.length} emails found from direct page scraping. Add a Tavily key in Settings to also search LinkedIn, ResearchGate, Google Scholar and college pages. For the rest: click "View faculty directory" to find the email manually.`;
    }
  }

  return NextResponse.json({ professors, note, tavilyUsed: !!tavilyKey });
}
