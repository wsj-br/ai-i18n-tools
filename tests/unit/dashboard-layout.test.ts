import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("src/dashboard-app/index.html", "utf8");

describe("dashboard card layout", () => {
  it("groups Documentation, UI, glossary, failures, markdown, and usage controls in labeled cards", () => {
    expect(html).toContain('id="panel-segments"');
    expect(html).toContain('id="seg-heading-filters"');
    expect(html).toContain('id="seg-heading-actions"');
    expect(html).toContain('id="ui-heading-filters"');
    expect(html).toContain('id="ui-catalog-wrap"');
    expect(html).toContain('id="up-heading-filters"');
    expect(html).toContain('id="gl-heading-add"');
    expect(html).toContain('id="gl-heading-filters"');
    expect(html).toContain('id="fail-heading-filters"');
    expect(html).toContain('id="mdiss-heading-filters"');
    expect(html).toContain('id="usage-heading-filters"');
    expect(html).toContain('id="usage-heading-maintenance"');
    expect(html).toContain('class="dash-toolbar"');
    expect(html).toContain('class="dash-toolbar dash-toolbar-stack"');
    expect(html).toContain('class="dash-field');
  });

  it("keeps existing control ids used by the dashboard scripts", () => {
    for (const id of [
      "seg-filter-filepath-select",
      "seg-btn-apply",
      "seg-btn-delete-filtered",
      "seg-select-filepath",
      "ui-filter-id",
      "ui-btn-apply",
      "ui-btn-delete-filtered",
      "up-btn-delete-filtered",
      "up-filter-status",
      "gl-new-original",
      "gl-btn-add",
      "gl-skip-add",
      "fail-sort",
      "mdiss-sort",
      "usage-delete-older-than",
      "models-provider",
      "models-max-price",
      "gr-filter-locale",
    ]) {
      expect(html).toContain(`id="${id}"`);
    }
  });
});
