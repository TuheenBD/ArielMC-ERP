import { SolarLead } from '@/types/crm';

export const AREL_CRM_PATCHES_STORAGE_KEY = 'arielmc_arel_crm_patches_v1';

export interface ArelLeadPatches {
  updated: Record<string, Partial<SolarLead>>;
  added: SolarLead[];
  deletedIds: string[];
}

const EMPTY_PATCHES: ArelLeadPatches = {
  updated: {},
  added: [],
  deletedIds: [],
};

export function readArelLeadPatches(): ArelLeadPatches {
  if (typeof window === 'undefined') return EMPTY_PATCHES;
  try {
    const raw = window.localStorage.getItem(AREL_CRM_PATCHES_STORAGE_KEY);
    if (!raw) return EMPTY_PATCHES;
    const parsed = JSON.parse(raw) as Partial<ArelLeadPatches>;
    return {
      updated: parsed.updated && typeof parsed.updated === 'object' ? parsed.updated : {},
      added: Array.isArray(parsed.added) ? parsed.added : [],
      deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
    };
  } catch {
    return EMPTY_PATCHES;
  }
}

export function writeArelLeadPatches(patches: ArelLeadPatches): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AREL_CRM_PATCHES_STORAGE_KEY, JSON.stringify(patches));
  } catch {
    // Ignore storage quota errors in restricted browser modes
  }
}

export function recordLeadPatchUpdate(leadId: string, patch: Partial<SolarLead>): void {
  const patches = readArelLeadPatches();
  const addedIdx = patches.added.findIndex((l) => l.id === leadId);
  if (addedIdx >= 0) {
    patches.added[addedIdx] = { ...patches.added[addedIdx], ...patch };
  } else {
    patches.updated[leadId] = { ...(patches.updated[leadId] || {}), ...patch };
  }
  writeArelLeadPatches(patches);
}

export function recordLeadAddition(newLead: SolarLead): void {
  const patches = readArelLeadPatches();
  patches.added = [newLead, ...patches.added.filter((l) => l.id !== newLead.id)];
  patches.deletedIds = patches.deletedIds.filter((id) => id !== newLead.id);
  writeArelLeadPatches(patches);
}

export function recordLeadDeletion(leadId: string): void {
  const patches = readArelLeadPatches();
  patches.added = patches.added.filter((l) => l.id !== leadId);
  delete patches.updated[leadId];
  if (!patches.deletedIds.includes(leadId)) {
    patches.deletedIds.push(leadId);
  }
  writeArelLeadPatches(patches);
}

/**
 * Merges seeded Active EPC leads, dynamically fetched BigQuery outreach leads,
 * and local browser edits/additions without hiding newly seeded records.
 */
export function mergeArelLeadCatalog(
  initialActiveLeads: SolarLead[],
  outreachLeads: SolarLead[]
): SolarLead[] {
  const patches = readArelLeadPatches();
  const deletedSet = new Set(patches.deletedIds);
  const seenIds = new Set<string>();
  const merged: SolarLead[] = [];

  for (const added of patches.added) {
    if (!deletedSet.has(added.id) && !seenIds.has(added.id)) {
      seenIds.add(added.id);
      merged.push(added);
    }
  }

  for (const lead of [...initialActiveLeads, ...outreachLeads]) {
    if (deletedSet.has(lead.id) || seenIds.has(lead.id)) continue;
    seenIds.add(lead.id);
    const override = patches.updated[lead.id];
    merged.push(override ? { ...lead, ...override } : lead);
  }

  return merged;
}

export async function fetchOutreachSolarLeads(): Promise<SolarLead[]> {
  const res = await fetch('/data/arel-outreach-leads.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to fetch AREL outreach leads (${res.status})`);
  const data = await res.json();
  return Array.isArray(data) ? (data as SolarLead[]) : [];
}
