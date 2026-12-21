// Limpa a marca antiga nos PDFs gratuitos PRESERVANDO o ASCII puro dos
// arquivos do repo (streams ASCIIHex/ASCII85 + Flate), para o PDF de origem
// já nascer limpo e poder ser enviado pelo conector do GitHub, que não
// aceita binário não-UTF8. O nome do site não é AndersonEdu: rodapé,
// metadados (Title/Author/Creator/Producer) e comentário do cabeçalho viram
// Anderson Palafoz, e a caixa interna de revisão da assinatura é removida
// (sem aplicar assinatura nenhuma). Streams de conteúdo alterados são
// recodificados em ASCIIHex; /Length e a tabela xref são recalculados.
// Idempotente: sem ocorrência, devolve o arquivo byte a byte igual e não
// grava nada. Se algo não puder ser validado, lança erro e não grava.
//
// Uso: node scripts/patch-pdf-brand-ascii.mjs [diretorio]  (padrão: public/materiais)
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const OLD_BRAND = "AndersonEdu";
const NEW_BRAND = "Anderson Palafoz";
// Mesma caixa interna removida pelo patch de build (scripts/patch-pdf-brand.mjs).
const INTERNAL_NOTE_BOX =
  /q\n1 0 0 1 45\.1378 [0-9.]+ cm\nq\n\.996078 \.94902 \.94902 rg[\s\S]*?\nQ\nQ\nQ\n/;

function decodeAsciiHex(data) {
  const hex = data.replace(/[^0-9a-fA-F>]/g, "").split(">")[0];
  return Buffer.from(hex.length % 2 ? `${hex}0` : hex, "hex");
}

function decodeAscii85(data) {
  const clean = data.replace(/\s/g, "").replace(/^<~/, "").replace(/~>$/, "");
  const out = [];
  let group = [];
  const flush = (chars, take) => {
    let value = 0;
    for (const ch of chars) value = value * 85 + (ch.charCodeAt(0) - 33);
    const bytes = [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
    out.push(...bytes.slice(0, take));
  };
  for (const ch of clean) {
    if (ch === "z" && group.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    group.push(ch);
    if (group.length === 5) {
      flush(group, 4);
      group = [];
    }
  }
  if (group.length > 1) flush([...group, ..."uuuu".slice(0, 5 - group.length)], group.length - 1);
  return Buffer.from(out);
}

function encodeAsciiHex(buffer) {
  const hex = buffer.toString("hex");
  const lines = [];
  for (let i = 0; i < hex.length; i += 72) lines.push(hex.slice(i, i + 72));
  return `${lines.join("\n")}\n>`;
}

// Decodifica um stream Flate com camada ASCII; null se não for esse formato
// ou se a decodificação falhar (ex.: imagem DCT, fonte binária).
function decodeFlateStream(dict, data) {
  if (!dict.includes("/FlateDecode")) return null;
  try {
    const raw = dict.includes("/ASCIIHexDecode")
      ? decodeAsciiHex(data)
      : dict.includes("/ASCII85Decode")
        ? decodeAscii85(data)
        : null;
    return raw ? zlib.inflateSync(raw).toString("latin1") : null;
  } catch {
    return null;
  }
}

function patchMetadata(text) {
  return text
    .replaceAll(OLD_BRAND, NEW_BRAND)
    .replace(/\/(Author|Creator|Producer) \((?:\\.|[^()\\])*\)/g, `/$1 (${NEW_BRAND})`);
}

export function patchPdfBuffer(input) {
  if (input.some((byte) => byte > 127)) {
    throw new Error("PDF não é 100% ASCII; patch ASCII recusado");
  }
  const source = input.toString("latin1");
  const objectStarts = [...source.matchAll(/^(\d+) (\d+) obj\n/gm)];
  const xrefAt = source.lastIndexOf("\nxref\n");
  const trailerAt = source.indexOf("trailer\n", xrefAt);
  const startxrefAt = source.indexOf("startxref\n", trailerAt);
  if (!objectStarts.length || xrefAt < 0 || trailerAt < 0 || startxrefAt < 0) {
    throw new Error("estrutura do PDF não reconhecida (objetos/xref/trailer)");
  }
  const trailer = source.slice(trailerAt, startxrefAt);
  const size = Number(trailer.match(/\/Size (\d+)/)?.[1]);
  if (!size) throw new Error("trailer sem /Size");

  let replacements = 0;
  let notesRemoved = 0;
  const header = patchMetadata(source.slice(0, objectStarts[0].index));
  replacements += source.slice(0, objectStarts[0].index).split(OLD_BRAND).length - 1;

  const objects = objectStarts.map((match, index) => {
    const start = match.index + match[0].length;
    const end = index + 1 < objectStarts.length ? objectStarts[index + 1].index : xrefAt + 1;
    const chunk = source.slice(start, end);
    if (!chunk.endsWith("\nendobj\n")) throw new Error(`objeto ${match[1]} sem endobj esperado`);
    let body = chunk.slice(0, -"\nendobj\n".length);

    const streamAt = body.indexOf("\nstream\n");
    if (streamAt < 0) {
      replacements += body.split(OLD_BRAND).length - 1;
      body = patchMetadata(body);
    } else {
      const dict = body.slice(0, streamAt);
      const data = body.slice(streamAt + "\nstream\n".length, -"\nendstream".length);
      if (!body.endsWith("\nendstream")) throw new Error(`objeto ${match[1]} sem endstream esperado`);
      const declared = dict.match(/\/Length (\d+)/);
      if (declared && Number(declared[1]) !== data.length) {
        throw new Error(`objeto ${match[1]}: /Length ${declared[1]} != ${data.length} bytes de stream`);
      }
      const text = decodeFlateStream(dict, data);
      const isContent = text !== null && text.includes("BT") && (text.includes("Tj") || text.includes("TJ"));
      const hasBrand = isContent && text.includes(OLD_BRAND);
      const hasNote = isContent && text.includes("Assinatura do certificado") && text.includes("lacuna para revis");
      if (hasBrand || hasNote) {
        let patched = text;
        if (hasNote) {
          patched = patched.replace(INTERNAL_NOTE_BOX, "");
          if (patched.includes("Assinatura do certificado")) {
            throw new Error(`objeto ${match[1]}: caixa da nota interna não removida por completo`);
          }
          notesRemoved += 1;
        }
        replacements += patched.split(OLD_BRAND).length - 1;
        patched = patched.replaceAll(OLD_BRAND, NEW_BRAND);
        const encoded = encodeAsciiHex(zlib.deflateSync(Buffer.from(patched, "latin1"), { level: 9 }));
        const newDict = patchMetadata(dict)
          .replace(/\/Filter \[[^\]]*\]/, "/Filter [ /ASCIIHexDecode /FlateDecode ]")
          .replace(/\/Length \d+/, `/Length ${encoded.length}`);
        body = `${newDict}\nstream\n${encoded}\nendstream`;
      } else {
        body = `${patchMetadata(dict)}\nstream\n${data}\nendstream`;
      }
    }
    return { num: Number(match[1]), gen: Number(match[2]), body };
  });

  const rebuilt = () => {
    let out = header;
    const offsets = new Map();
    for (const obj of objects) {
      offsets.set(obj.num, out.length);
      out += `${obj.num} ${obj.gen} obj\n${obj.body}\nendobj\n`;
    }
    const xrefOffset = out.length;
    out += `xref\n0 ${size}\n0000000000 65535 f \n`;
    for (let num = 1; num < size; num += 1) {
      const obj = objects.find((candidate) => candidate.num === num);
      out += obj
        ? `${String(offsets.get(num)).padStart(10, "0")} ${String(obj.gen).padStart(5, "0")} n \n`
        : "0000000000 65535 f \n";
    }
    out += `${trailer}startxref\n${xrefOffset}\n%%EOF\n`;
    return Buffer.from(out, "latin1");
  };

  const output = rebuilt();
  if (output.equals(input)) return { buffer: input, changed: false, replacements, notesRemoved };

  // Validação antes de gravar: ASCII puro, sem marca antiga em lugar nenhum
  // (cru ou na camada de texto) e segunda passada sem nenhuma alteração.
  if (output.some((byte) => byte > 127)) throw new Error("saída não é 100% ASCII");
  const outText = output.toString("latin1");
  if (outText.includes(OLD_BRAND)) throw new Error("marca antiga restou no arquivo cru");
  for (const match of outText.matchAll(/\nstream\n([\s\S]*?)\nendstream/g)) {
    const dict = outText.slice(Math.max(0, match.index - 300), match.index);
    const text = decodeFlateStream(dict, match[1]);
    if (text?.includes("BT") && (text.includes(OLD_BRAND) || text.includes("Assinatura do certificado"))) {
      throw new Error("marca antiga ou nota interna restou na camada de texto");
    }
  }
  if (!patchPdfBuffer(output).buffer.equals(output)) throw new Error("patch não é idempotente");
  return { buffer: output, changed: true, replacements, notesRemoved };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(process.cwd(), "public", "materiais");
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".pdf")).sort()) {
    const fullPath = path.join(dir, file);
    const { buffer, changed, replacements, notesRemoved } = patchPdfBuffer(fs.readFileSync(fullPath));
    if (!changed) {
      console.log(`patch-pdf-brand-ascii: ${file} já limpo, sem alteração`);
      continue;
    }
    fs.writeFileSync(fullPath, buffer);
    console.log(
      `patch-pdf-brand-ascii: ${file} (${replacements} ocorrências de marca, ${notesRemoved} nota(s) interna(s) removida(s), ASCII preservado)`,
    );
  }
}
