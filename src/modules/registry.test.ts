import { describe, expect, it } from 'vitest';
import { getModule, modules, sections } from './registry';

describe('module registry', () => {
  it('has unique ids and routes', () => {
    expect(new Set(modules.map((m) => m.id)).size).toBe(modules.length);
    expect(new Set(modules.map((m) => m.route)).size).toBe(modules.length);
  });

  it('uses plain hash names for routes', () => {
    for (const m of modules) expect(m.route).toMatch(/^[a-z0-9-]+$/);
  });

  it('resolves every prerequisite and leads-to link', () => {
    for (const m of modules) {
      for (const id of [...m.prerequisites, ...m.leadsTo]) expect(getModule(id), `${m.id} → ${id}`).toBeDefined();
    }
  });

  it('keeps prerequisites and leads-to links symmetric', () => {
    for (const m of modules) {
      for (const p of m.prerequisites) expect(getModule(p)!.leadsTo).toContain(m.id);
    }
  });

  it('has no prerequisite cycles', () => {
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (id: string) => {
      expect(state.get(id), `cycle through ${id}`).not.toBe('visiting');
      if (state.get(id) === 'done') return;
      state.set(id, 'visiting');
      for (const p of getModule(id)!.prerequisites) visit(p);
      state.set(id, 'done');
    };
    for (const m of modules) visit(m.id);
  });

  it('ties every checklist item to a module in the same track', () => {
    for (const s of sections) {
      for (const item of s.checklist) expect(getModule(item.module)?.section, item.text).toBe(s.id);
    }
  });

  it('covers every module in some checklist', () => {
    const covered = new Set(sections.flatMap((s) => s.checklist.map((c) => c.module)));
    for (const m of modules) expect(covered.has(m.id), m.id).toBe(true);
  });
});
