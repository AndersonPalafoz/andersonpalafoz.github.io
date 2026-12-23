import { describe, expect, it } from "vitest";
import { hashPassword, isPasswordAcceptable, verifyPassword } from "./password";

describe("password security", () => {
  it("hashes and verifies a valid password without storing plaintext", () => {
    const password = "English123!x";
    const stored = hashPassword(password);
    expect(stored).not.toContain(password);
    expect(verifyPassword(password, stored)).toBe(true);
    expect(verifyPassword("Wrong123!xx", stored)).toBe(false);
  });

  it("requires 12-128 chars with letter, uppercase, number and symbol", () => {
    expect(isPasswordAcceptable("English123!x")).toBe(true);
    expect(isPasswordAcceptable("English123")).toBe(false); // antiga: curta e sem símbolo
    expect(isPasswordAcceptable("english123!x")).toBe(false); // sem maiúscula
    expect(isPasswordAcceptable("ENGLISH123!X")).toBe(true);
    expect(isPasswordAcceptable("Englishabc!x")).toBe(false); // sem número
    expect(isPasswordAcceptable("English1234x")).toBe(false); // sem símbolo
    expect(isPasswordAcceptable("12345678901!")).toBe(false); // sem letra
    expect(isPasswordAcceptable("Ab1!cdefghi")).toBe(false); // 11 caracteres
    expect(isPasswordAcceptable("Ab1!cdefghij")).toBe(true); // 12 caracteres
    expect(isPasswordAcceptable(`Aa1!${"x".repeat(124)}`)).toBe(true); // 128
    expect(isPasswordAcceptable(`Aa1!${"x".repeat(125)}`)).toBe(false); // 129
  });

  it("refuses passwords over 1024 chars before hashing comparison", () => {
    const stored = hashPassword("English123!x");
    expect(verifyPassword("x".repeat(1025), stored)).toBe(false);
    const longPassword = `Aa1!${"x".repeat(1020)}`; // 1024 caracteres
    expect(longPassword).toHaveLength(1024);
    expect(verifyPassword(longPassword, hashPassword(longPassword))).toBe(true);
  });
});
