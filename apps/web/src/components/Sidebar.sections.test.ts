import { describe, expect, it } from "vite-plus/test";

import {
  formatSidebarProjectSections,
  groupFoldersIntoSections,
  parseSidebarProjectSections,
  sidebarFolderNames,
  sidebarSectionPatternMatches,
} from "./Sidebar.logic";

describe("sidebar project sections", () => {
  it("matches globs case-insensitively", () => {
    expect(sidebarSectionPatternMatches("atab*", "ATAB-Marketing-OS")).toBe(true);
    expect(sidebarSectionPatternMatches("*arbor*", "Consulting-Arbor-Inventory")).toBe(true);
    expect(sidebarSectionPatternMatches("snap-a-slip", "Snap-a-slip")).toBe(true);
    expect(sidebarSectionPatternMatches("atab*", "wt-atab")).toBe(false);
    expect(sidebarSectionPatternMatches("a.b", "axb")).toBe(false);
  });

  it("orders folders by section, first match wins, unmatched last", () => {
    const rules = parseSidebarProjectSections(
      "Products: *goalpha*, snap-a-slip\nInternal: atab*, *atab*\nEmpty: nothing-matches",
    );
    const sections = groupFoldersIntoSections(
      ["atab-marketing-os", "Product-GoAlpha", "misc", "Snap-a-slip"],
      rules,
      (name) => [name],
    );
    expect(sections).toEqual([
      { name: "Products", folders: ["Product-GoAlpha", "Snap-a-slip"] },
      { name: "Internal", folders: ["atab-marketing-os"] },
      { name: null, folders: ["misc"] },
    ]);
  });

  it("round-trips the settings text and skips malformed lines", () => {
    const rules = parseSidebarProjectSections("Arbor: *arbor* ,\nno colon here\nBlank:\n");
    expect(rules).toEqual([{ name: "Arbor", patterns: ["*arbor*"] }]);
    expect(formatSidebarProjectSections(rules)).toBe("Arbor: *arbor*");
  });

  it("matches on each checkout's directory name", () => {
    expect(
      sidebarFolderNames({
        displayName: "GoAlpha",
        memberProjects: [{ workspaceRoot: "/home/me/Atab/wt-goalpha-go/" }],
      }),
    ).toEqual(["GoAlpha", "wt-goalpha-go"]);
  });
});
