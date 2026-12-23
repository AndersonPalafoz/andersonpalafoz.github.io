import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmailNotification } from "./email";

describe("sendEmailNotification", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.RESEND_API_KEY; });
  it("sem chave: não finge sucesso", async () => {
    const r = await sendEmailNotification({ to: "a@example.com", subject: "Oi", htmlContent: "<p>Oi</p>" });
    expect(r).toEqual({ success: false, configured: false, dispatchedTo: "a@example.com" });
  });
  it("resend recusa: success false", async () => {
    process.env.RESEND_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    const r = await sendEmailNotification({ to: "a@example.com", subject: "Oi", htmlContent: "<p>Oi</p>" });
    expect(r.success).toBe(false); expect(r.configured).toBe(true);
  });
  it("resend aceita: success true e reply_to enviado", async () => {
    process.env.RESEND_API_KEY = "test-key";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const r = await sendEmailNotification({ to: "a@example.com", subject: "Oi", htmlContent: "<p>Oi</p>", replyTo: "b@example.com" });
    expect(r.success).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).reply_to).toBe("b@example.com");
  });
});
