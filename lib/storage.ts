import type { Application, ProjectRecord } from "@/types/crm";

const APP_KEY  = "job_outreach_crm_v1";
const PROJ_KEY = "job_outreach_projects_v1";

// ─── Applications ──────────────────────────────────────────────────────────

export function loadApplications(): Application[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(APP_KEY);
    if (!raw) return [];
    const apps = JSON.parse(raw) as Application[];
    // Back-compat: tag old apps without appType
    return apps.map(a => ({ ...a, appType: a.appType ?? "job" }));
  } catch { return []; }
}

export function saveApplications(apps: Application[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(APP_KEY, JSON.stringify(apps));
}

export function upsertApplication(app: Application): Application[] {
  const apps = loadApplications();
  const idx  = apps.findIndex(a => a.id === app.id);
  if (idx === -1) apps.unshift(app);
  else apps[idx] = app;
  saveApplications(apps);
  return apps;
}

export function deleteApplication(id: string): Application[] {
  const apps = loadApplications().filter(a => a.id !== id);
  saveApplications(apps);
  return apps;
}

export function getApplication(id: string): Application | undefined {
  return loadApplications().find(a => a.id === id);
}

// ─── Projects ──────────────────────────────────────────────────────────────

export function loadProjects(): ProjectRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROJ_KEY);
    return raw ? (JSON.parse(raw) as ProjectRecord[]) : [];
  } catch { return []; }
}

export function saveProjects(projects: ProjectRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PROJ_KEY, JSON.stringify(projects));
}

export function upsertProject(project: ProjectRecord): ProjectRecord[] {
  const projects = loadProjects();
  const idx = projects.findIndex(p => p.id === project.id);
  if (idx === -1) projects.unshift(project);
  else projects[idx] = project;
  saveProjects(projects);
  return projects;
}

export function deleteProject(id: string): ProjectRecord[] {
  const projects = loadProjects().filter(p => p.id !== id);
  saveProjects(projects);
  return projects;
}
