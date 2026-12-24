import { describe, it, expect } from "vitest";
import { exportTeacherPublicationToGoogle } from "./teacher-google-export";

describe("Teacher Google Export Contract", () => {
  it("deve exportar publicações para o Google Drive particular do professor com sucesso", async () => {
    const res = await exportTeacherPublicationToGoogle({
      title: "Curso de Inglês Instrumental",
      description: "Material avançado para leitura técnica.",
      targetType: "drive",
    });

    expect(res.success).toBe(true);
    expect(res.target).toBe("drive");
    expect(res.destinationId).toBeDefined();
  });

});
