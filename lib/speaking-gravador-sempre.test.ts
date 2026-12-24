import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("speaking: gravador sempre (atividade e treino livre)", () => {
  it("aula: gravador não depende de atividade cadastrada; envio, sim", () => {
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).not.toContain("disabled={!speakingActivity || savingSpeaking}");
    expect(page).toContain("Gravar treino livre");
    expect(page).toContain("Enviar para o professor");
    expect(page).toContain("sem atividade de Speaking nesta aula, esta gravação não é enviada nem salva");
  });

  it("dashboard: gravador também carregando/com erro, com arquivo alternativo", () => {
    const page = read("app/dashboard/speaking/page.tsx");
    expect(page).toContain("(loading || loadError) &&");
    expect(page).toContain("allowFileFallback");
    expect(page.split("AudioRecorder").length).toBeGreaterThan(3);
  });

  it("gravador: formato suportado, erro tratado e microfone liberado", () => {
    const recorder = read("components/audio-recorder.tsx");
    expect(recorder).toContain("pickRecorderMimeType");
    expect(recorder).toContain("MediaRecorder.isTypeSupported");
    expect(recorder).toContain("recorder.onerror");
    expect(recorder).toContain("recorder.start(1000)");
    expect(recorder).toContain("Abrindo o microfone");
    expect(recorder).toContain("getUserMedia({ audio: true })");
  });
});
