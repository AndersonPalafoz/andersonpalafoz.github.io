// Capas da vitrine servidas por URL (cache imutável), fora do JS/HTML.
// Os dados base64 ficam só no servidor, em components/materiais-capas*.ts,
// importados dinamicamente por app/api/capas/[slug]/route.ts.
export const MATERIAL_COVER_URLS = {
  guiaSobrevivencia: "/api/capas/guia-sobrevivencia.jpg",
  frasesDiaADia: "/api/capas/frases-dia-a-dia.jpg",
  workbookPresentSimple: "/api/capas/workbook-present-simple.jpg",
  entrevistas: "/api/capas/entrevistas.jpg",
  trabalhoMensagens: "/api/capas/trabalho-mensagens.jpg",
  workbookPastSimple: "/api/capas/workbook-past-simple.jpg",
  guiaPronunciaTh: "/api/capas/guia-pronuncia-th.jpg",
  guiaTemposPassado: "/api/capas/guia-tempos-passado.jpg",
  guiaVerbosModais: "/api/capas/guia-verbos-modais.jpg",
  guiaSintaxeAvancada: "/api/capas/guia-sintaxe-avancada.jpg",
} as const;
