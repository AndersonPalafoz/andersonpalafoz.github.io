import { describe, expect, it } from "vitest";
import { roleLabel, studentStatusMeta } from "./status-labels";

describe("status labels", () => {
  it("labels the real super_admin role", () => {
    expect(roleLabel("super_admin")).toBe("Superadmin");
  });

  it("does not present a missing student status as active", () => {
    expect(studentStatusMeta(null).label).toBe("Sem status");
    expect(studentStatusMeta(undefined).label).toBe("Sem status");
  });
});
