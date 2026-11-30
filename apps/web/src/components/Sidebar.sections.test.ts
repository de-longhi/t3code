import { describe, expect, it } from "vite-plus/test";

import {
  assignSidebarSections,
  carrySidebarSectionExtras,
  sidebarSectionChatPrompt,
  updateSidebarSection,
  moveFolderToSection,
  removeSidebarSection,
  renameSidebarSection,
  sidebarSectionIndexForNames,
  sidebarSectionTitleMatches,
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

describe("sidebar section membership", () => {
  it("names the section a lone folder falls in, or none", () => {
    const rules = parseSidebarProjectSections("Arbor: *arbor*");
    const sectionOf = (workspaceRoot: string) =>
      groupFoldersIntoSections(
        [{ displayName: "x", memberProjects: [{ workspaceRoot }] }],
        rules,
        sidebarFolderNames,
      )[0]?.name;
    expect(sectionOf("/ssd/Atab/Consulting-Arbor")).toBe("Arbor");
    expect(sectionOf("/ssd/Atab/HadedaHealth")).toBeNull();
  });
});

describe("sidebar sections by thread title", () => {
  it("matches title words, not fragments", () => {
    expect(sidebarSectionTitleMatches("*arbor*", "Set up Arbor practice build")).toBe(true);
    expect(sidebarSectionTitleMatches("*goalpha*", "Onboard GoAlpha project")).toBe(true);
    expect(sidebarSectionTitleMatches("mp*", "Build MP Group business system")).toBe(true);
    expect(sidebarSectionTitleMatches("mp*", "Compare quotes")).toBe(false);
    expect(sidebarSectionTitleMatches("*ym*", "Fix rhythm of emails")).toBe(false);
    expect(sidebarSectionTitleMatches("*ym*", "YM stock sync")).toBe(true);
  });

  it("splits a catch-all project's chats across sections and keeps the rest", () => {
    const rules = parseSidebarProjectSections(
      "Arbor: *arbor*\nMP: mp*\nProducts: *goalpha*\nInternal: atab-*",
    );
    const atab = {
      name: "Atab",
      threads: [
        "Set up Arbor practice build",
        "Build MP Group business system",
        "Onboard GoAlpha project",
        "Plan the week",
      ],
    };
    const inventory = { name: "Consulting-Arbor-Inventory", threads: ["Fix stock bug about MP"] };
    const sections = assignSidebarSections([atab, inventory], rules, {
      folderNames: (folder) => [folder.name],
      threads: (folder) => folder.threads,
      threadTitle: (title) => title,
      withThreads: (folder, threads, section) => ({
        name: section ? `${folder.name}#${section}` : folder.name,
        threads,
      }),
    });
    expect(sections).toEqual([
      {
        name: "Arbor",
        folders: [{ name: "Atab#Arbor", threads: ["Set up Arbor practice build"] }, inventory],
      },
      { name: "MP", folders: [{ name: "Atab#MP", threads: ["Build MP Group business system"] }] },
      {
        name: "Products",
        folders: [{ name: "Atab#Products", threads: ["Onboard GoAlpha project"] }],
      },
      { name: null, folders: [{ name: "Atab", threads: ["Plan the week"] }] },
    ]);
  });
});

describe("editing sidebar groups", () => {
  const rules = parseSidebarProjectSections("Arbor: *arbor*\nYourmart: *yourmart*");
  const names = ["Arbor Inventory", "Consulting-Arbor-Inventory"];

  it("moves a wildcard-matched folder by its exact name, which beats the wildcard", () => {
    const moved = moveFolderToSection(rules, "Consulting-Arbor-Inventory", names, "Yourmart");
    expect(formatSidebarProjectSections(moved)).toBe(
      "Arbor: *arbor*\nYourmart: *yourmart*, Consulting-Arbor-Inventory",
    );
    expect(sidebarSectionIndexForNames(moved, names)).toBe(1);
  });

  it("creates a new group and takes the folder out of its old pick", () => {
    const first = moveFolderToSection(rules, "Consulting-Arbor-Inventory", names, "Yourmart");
    const moved = moveFolderToSection(first, "Consulting-Arbor-Inventory", names, "Clients");
    expect(formatSidebarProjectSections(moved)).toBe(
      "Arbor: *arbor*\nYourmart: *yourmart*\nClients: Consulting-Arbor-Inventory",
    );
  });

  it("ungroups a wildcard match with an exclusion", () => {
    const moved = moveFolderToSection(rules, "Consulting-Arbor-Inventory", names, null);
    expect(formatSidebarProjectSections(moved)).toBe(
      "Arbor: *arbor*, !Consulting-Arbor-Inventory\nYourmart: *yourmart*",
    );
    expect(sidebarSectionIndexForNames(moved, names)).toBe(-1);
    expect(sidebarSectionIndexForNames(moved, ["Consulting-Arbor"])).toBe(0);
  });

  it("renames and removes groups", () => {
    expect(renameSidebarSection(rules, "Arbor", " Arbor Systems ")[0]?.name).toBe("Arbor Systems");
    expect(removeSidebarSection(rules, "Arbor").map((rule) => rule.name)).toEqual(["Yourmart"]);
  });
});

describe("group context", () => {
  const rules = [
    { name: "Arbor", patterns: ["*arbor*"], context: "Client: Arbor Systems", home: "/a" },
  ];

  it("keeps notes and home when patterns are retyped", () => {
    const next = carrySidebarSectionExtras(parseSidebarProjectSections("Arbor: arbor-*"), rules);
    expect(next).toEqual([
      { name: "Arbor", patterns: ["arbor-*"], context: "Client: Arbor Systems", home: "/a" },
    ]);
  });

  it("clears empty notes and opens chats with the rest", () => {
    expect(updateSidebarSection(rules, "Arbor", { context: "  " })[0]).toEqual({
      name: "Arbor",
      patterns: ["*arbor*"],
      home: "/a",
    });
    expect(sidebarSectionChatPrompt(rules[0]!)).toBe(
      "Context for Arbor:\nClient: Arbor Systems\n\n",
    );
    expect(sidebarSectionChatPrompt({ name: "X", patterns: ["x"] })).toBeUndefined();
  });

  it("keeps notes when a folder moves groups", () => {
    const moved = moveFolderToSection(rules, "Consulting-Arbor", ["Consulting-Arbor"], "Other");
    expect(moved[0]?.context).toBe("Client: Arbor Systems");
  });
});
