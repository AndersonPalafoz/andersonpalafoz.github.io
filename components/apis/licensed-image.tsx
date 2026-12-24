import type { LicensedImage as LicensedImageData } from "@/lib/apis/images";

/**
 * Imagem licenciada sempre com crédito, licença e fonte visíveis
 * (16px, link 44px). Candidata de revisão (reviewOnly) ou sem porquê
 * pedagógico (why) não renderiza para aluno: primeiro Anderson/
 * professor preenche o porquê e o registro em docs/midia-registro.md.
 */
export function LicensedImage({ image, alt }: {
  image: LicensedImageData; alt: string;
}) {
  if (image.reviewOnly || !image.why?.trim()) return null;
  const linkStyle = {
    fontSize: 16, minHeight: 44, display: "inline-flex",
    alignItems: "center", color: "#B5121B",
  } as const;
  return (
    <figure style={{ margin: 0, display: "grid", gap: 8 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.imageUrl} alt={alt} loading="lazy"
        style={{ width: "100%", height: "auto", borderRadius: 12 }} />
      <figcaption style={{ fontSize: 16, lineHeight: 1.4 }}>
        {image.attribution}{" "}
        {image.licenseUrl ? (
          <a href={image.licenseUrl} target="_blank" rel="noopener noreferrer"
            style={linkStyle}>
            Licença {image.license}
          </a>
        ) : (
          <span>Licença {image.license}</span>
        )}{" "}
        <a href={image.pageUrl} target="_blank" rel="noopener noreferrer"
          style={linkStyle}>
          Fonte
        </a>
      </figcaption>
    </figure>
  );
}
