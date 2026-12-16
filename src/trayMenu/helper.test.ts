import { describe, expect, it, vi } from "vitest";

import type { Record } from "../shared/pb/api";
import Helper from "./helper";

vi.mock("electron", () => ({
  ipcMain: { emit: vi.fn() },
  nativeImage: { createFromPath: vi.fn() },
}));

vi.mock("../main/binaries", () => ({
  getAssetPath: vi.fn(),
  menuIconPath: "/icons",
}));

const record = (name: string, tags: string[]): Record => ({
  id: name,
  conn: { name, remoteAddr: "localhost:1234" },
  tags,
});

describe("tray menu", () => {
  it("sorts folders and exposes Open while preserving the command order", () => {
    const tags = ["services", "dev", "!!!main", "Dev 10", "dev 2"];
    const helper = new Helper([], {}, tags, null, null);

    expect(helper.buildMenuTemplate().map((item) => item.label ?? item.type)).toEqual([
      "Add Connection",
      "Load Connections",
      "Open",
      "separator",
      "!!!main",
      "dev",
      "dev 2",
      "Dev 10",
      "services",
      "separator",
      "Quit",
    ]);
    expect(tags).toEqual(["services", "dev", "!!!main", "Dev 10", "dev 2"]);
  });

  it("sorts connections by name inside folders without mutating the records", () => {
    const records = [
      record("Postgres Main Dev", ["dev"]),
      record("apollo Router Dev", ["dev"]),
      record("Postgres Contacts Dev", ["dev"]),
      record("Subgraph 10", ["dev"]),
      record("Subgraph 2", ["dev"]),
    ];
    const helper = new Helper(records, {}, ["dev"], null, null);

    expect(helper.buildFolderSubmenu(records).map((item) => item.label ?? item.type)).toEqual([
      "Connect All",
      "Disconnect All",
      "separator",
      "apollo Router Dev",
      "Postgres Contacts Dev",
      "Postgres Main Dev",
      "Subgraph 2",
      "Subgraph 10",
    ]);
    expect(records.map((item) => item.conn?.name)).toEqual([
      "Postgres Main Dev",
      "apollo Router Dev",
      "Postgres Contacts Dev",
      "Subgraph 10",
      "Subgraph 2",
    ]);
  });
});
