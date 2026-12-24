// Build: aplica a logo aprovada em 22/12/2026 nos PDFs gratuitos e troca a
// marca antiga se algum voltar sujo (o nome do site não é AndersonEdu).
// Os PDFs binários do repo não são commitados alterados: a logo fica
// codificada em texto em lib/brand-data e é desenhada sobre a antiga a cada
// build, com marcador nos metadados para nunca aplicar duas vezes no mesmo
// arquivo gerado.
import { PDFDocument, PDFRawStream, decodePDFRawStream, PDFName, PDFArray, rgb } from "pdf-lib";
import fs from "node:fs";
import path from "node:path";

const MARKER = "logo-aprovada-v5-20261223";

function readBrandPng(slug) {
  const source = fs.readFileSync(path.join(process.cwd(), "lib", "brand-data", `${slug}.ts`), "utf8");
  const base64 = [...source.matchAll(/"([A-Za-z0-9+/=]+)"/g)].map((match) => match[1]).join("");
  return new Uint8Array(Buffer.from(base64, "base64"));
}

const horizontalBytes = readBrandPng("logo-horizontal-v5");
const compactBytes = readBrandPng("logo-compacta-v5");
const dir = path.join(process.cwd(), "public", "materiais");

for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".pdf"))) {
  const fullPath = path.join(dir, file);
  const doc = await PDFDocument.load(fs.readFileSync(fullPath));
  let replaced = 0;

  for (const page of doc.getPages()) {
    const streams = [];
    const collect = (obj) => {
      const resolved = doc.context.lookup(obj);
      if (resolved instanceof PDFArray) resolved.asArray().forEach(collect);
      else if (resolved instanceof PDFRawStream) streams.push(resolved);
    };
    collect(page.node.get(PDFName.of("Contents")));
    for (const stream of streams) {
      let text = Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
      const hasBrand = text.includes("AndersonEdu");
      const hasInternalNote = text.includes("Assinatura do certificado") && text.includes("lacuna para revis");
      if (!hasBrand && !hasInternalNote) continue;
      if (hasInternalNote) {
        text = text.replace(/q\n1 0 0 1 45\.1378 [0-9.]+ cm\nq\n\.996078 \.94902 \.94902 rg[\s\S]*?\nQ\nQ\nQ\n/, "");
        replaced += 1;
      }
      replaced += text.split("AndersonEdu").length - 1;
      const patched = Buffer.from(text.replaceAll("AndersonEdu", "Anderson Palafoz"), "latin1");
      page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(patched)));
    }
  }

  const title = doc.getTitle() || "";
  const keywords = doc.getKeywords() || "";
  const needsLogo = !keywords.includes(MARKER);
  if (replaced === 0 && !title.includes("AndersonEdu") && !needsLogo) continue;

  if (needsLogo) {
    const horizontal = await doc.embedPng(horizontalBytes);
    const compact = await doc.embedPng(compactBytes);
    doc.getPages().forEach((page, index) => {
      const { width, height } = page.getSize();
      if (index === 0 && file.startsWith("ingles-no-trabalho")) {
        page.drawRectangle({ x: 170, y: height - 118, width: 255, height: 58, color: rgb(1, 1, 1) });
        const h = 46;
        const w = (h * horizontal.width) / horizontal.height;
        page.drawImage(horizontal, { x: (width - w) / 2, y: height - 112, width: w, height: h });
      } else if (index === 0) {
        page.drawRectangle({ x: 115, y: height - 132, width: 365, height: 88, color: rgb(1, 1, 1) });
        const h = 72;
        const w = (h * horizontal.width) / horizontal.height;
        page.drawImage(horizontal, { x: (width - w) / 2, y: height - 126, width: w, height: h });
      } else {
        page.drawRectangle({ x: 28, y: height - 64, width: 122, height: 52, color: rgb(1, 1, 1) });
        const h = 30;
        const w = (h * compact.width) / compact.height;
        page.drawImage(compact, { x: 34, y: height - 54, width: w, height: h });
      }
    });
  }

  doc.setTitle(title.replaceAll("AndersonEdu", "Anderson Palafoz"));
  doc.setAuthor("Anderson Palafoz");
  doc.setCreator("Anderson Palafoz");
  doc.setProducer("Anderson Palafoz");
  doc.setKeywords([...new Set([...keywords.split(/[,\s]+/).filter(Boolean), MARKER])]);
  fs.writeFileSync(fullPath, await doc.save());
  console.log(`patch-pdf-brand: ${file} (logo aprovada, ${replaced} ocorrências de texto)`);
}
