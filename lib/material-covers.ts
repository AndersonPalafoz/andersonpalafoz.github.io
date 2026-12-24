// Capas da vitrine servidas por URL versionada (?v=N): ao trocar uma capa,
// suba a versão daquela URL — sem isso o cache imutável prenderia a antiga (B17).
// Os dados base64 ficam só no servidor, em components/materiais-capas*.ts,
// importados dinamicamente por app/api/capas/[slug]/route.ts.
export const MATERIAL_COVER_URLS = {
  guiaSobrevivencia: "/api/capas/guia-sobrevivencia.jpg?v=1",
  frasesDiaADia: "/api/capas/frases-dia-a-dia.jpg?v=1",
  workbookPresentSimple: "/api/capas/workbook-present-simple.jpg?v=1",
  entrevistas: "/api/capas/entrevistas.jpg?v=1",
  trabalhoMensagens: "/api/capas/trabalho-mensagens.jpg?v=1",
  workbookPastSimple: "/api/capas/workbook-past-simple.jpg?v=1",
  guiaPronunciaTh: "/api/capas/guia-pronuncia-th.jpg?v=1",
  guiaTemposPassado: "/api/capas/guia-tempos-passado.jpg?v=1",
  guiaVerbosModais: "/api/capas/guia-verbos-modais.jpg?v=1",
  guiaSintaxeAvancada: "/api/capas/guia-sintaxe-avancada.jpg?v=1",
} as const;
