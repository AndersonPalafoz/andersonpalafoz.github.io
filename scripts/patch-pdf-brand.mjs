// Rede de segurança no build: troca a marca antiga nos PDFs gratuitos se
// algum voltar sujo — o nome do site não é AndersonEdu. Os PDFs do repo já
// estão limpos na origem (scripts/patch-pdf-brand-ascii.mjs, que preserva o
// ASCII puro), então aqui é no-op: sem ocorrência, não altera nada. Se um
// dia ele alterar, a saída é binário não-UTF8 e NÃO deve ser commitada;
// limpe a origem com o script ASCII.
import { PDFDocument, PDFRawStream, decodePDFRawStream, PDFName, PDFArray } from "pdf-lib";
import fs from "node:fs";
import path from "node:path";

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
        // Remove a caixa interna de revisão (fundo, borda e camada de texto),
        // sem aplicar assinatura nem alterar o conteúdo pedagógico.
        text = text.replace(/q\n1 0 0 1 45\.1378 [0-9.]+ cm\nq\n\.996078 \.94902 \.94902 rg[\s\S]*?\nQ\nQ\nQ\n/, "");
        replaced += 1;
      }
      replaced += text.split("AndersonEdu").length - 1;
      const patched = Buffer.from(text.replaceAll("AndersonEdu", "Anderson Palafoz"), "latin1");
      page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(patched)));
    }
  }
  const title = doc.getTitle() || "";
  if (replaced === 0 && !title.includes("AndersonEdu")) continue;
  doc.setTitle(title.replaceAll("AndersonEdu", "Anderson Palafoz"));
  doc.setAuthor("Anderson Palafoz");
  doc.setCreator("Anderson Palafoz");
  doc.setProducer("Anderson Palafoz");
  fs.writeFileSync(fullPath, await doc.save());
  console.log(`patch-pdf-brand: ${file} (${replaced} ocorrências)`);
}
