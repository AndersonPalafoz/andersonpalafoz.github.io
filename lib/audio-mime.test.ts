import { describe, expect, it } from "vitest";
import {
  audioExtensionForMimeType,
  isSupportedAudioMimeType,
  normalizeAudioMimeType,
} from "@/lib/audio-mime";
import { validateLearningAudio } from "@/lib/learning-storage";

describe("mime de áudio gravado no navegador", () => {
  it("normaliza codecs do Chrome/A14 e do Safari", () => {
    expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(normalizeAudioMimeType("audio/ogg; codecs=opus")).toBe("audio/ogg");
    expect(normalizeAudioMimeType("AUDIO/MP4")).toBe("audio/mp4");
    expect(normalizeAudioMimeType("audio/x-wav")).toBe("audio/wav");
    expect(normalizeAudioMimeType("")).toBe("");
    expect(normalizeAudioMimeType(null)).toBe("");
  });

  it("aceita webm/ogg/mp3/wav/mp4 e recusa tipo falso", () => {
    for (const mime of ["audio/webm;codecs=opus", "audio/ogg", "audio/mpeg", "audio/wav", "audio/mp4"]) {
      expect(isSupportedAudioMimeType(mime)).toBe(true);
      expect(validateLearningAudio({ mimeType: mime, size: 1024 })).toEqual({ valid: true });
    }
    expect(isSupportedAudioMimeType("video/mp4")).toBe(false);
    expect(validateLearningAudio({ mimeType: "application/pdf", size: 1024 }).valid).toBe(false);
  });

  it("mantém a conferência de conteúdo mesmo com codecs", () => {
    const fakeWebm = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF
    expect(
      validateLearningAudio({ mimeType: "audio/webm;codecs=opus", size: 4, bytes: fakeWebm }).valid,
    ).toBe(false);
    const realWebm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);
    expect(
      validateLearningAudio({ mimeType: "audio/webm;codecs=opus", size: 4, bytes: realWebm }),
    ).toEqual({ valid: true });
  });

  it("nomeia o arquivo pela extensão real do formato", () => {
    expect(audioExtensionForMimeType("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtensionForMimeType("audio/mp4")).toBe("mp4");
    expect(audioExtensionForMimeType("audio/mpeg")).toBe("mp3");
    expect(audioExtensionForMimeType("audio/wav")).toBe("wav");
  });
});
