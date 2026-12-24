"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Campo anti-spam acessível: resolve a prova de trabalho em segundo
 * plano (sem quebra-cabeça, sem cookie) e entrega a solução num campo
 * oculto. Se o desafio falhar, o formulário segue com honeypot+tempo
 * no servidor — aluno de verdade nunca fica travado por isto.
 */
type Challenge = { salt: string; difficulty: number; expiresAt: number;
  signature: string };

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256",
    new TextEncoder().encode(text));
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hasLeadingZeroBits(hashHex: string, bits: number): boolean {
  let remaining = bits;
  for (const char of hashHex) {
    const nibble = parseInt(char, 16);
    if (remaining >= 4) {
      if (nibble !== 0) return false;
      remaining -= 4;
    } else return nibble < 2 ** (4 - remaining);
    if (remaining === 0) return true;
  }
  return remaining === 0;
}

export function AntispamField({ name = "antispam" }: { name?: string }) {
  const [solution, setSolution] = useState("");
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/apis/antispam/challenge",
          { credentials: "omit" });
        if (!res.ok) return;
        const challenge = (await res.json()) as Challenge;
        for (let nonce = 0; nonce < 5_000_000 && !cancelled; nonce++) {
          const hash = await sha256Hex(`${challenge.salt}.${nonce}`);
          if (hasLeadingZeroBits(hash, challenge.difficulty)) {
            if (!cancelled) {
              setSolution(JSON.stringify({ ...challenge, nonce }));
            }
            return;
          }
        }
      } catch { /* fallback servidor: honeypot + tempo mínimo */ }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <input type="hidden" name={name} value={solution} />
      <input type="hidden" name="form-started-at" value={startedAt.current} />
      {/* Honeypot: invisível e fora da navegação por teclado/leitor. */}
      <div aria-hidden="true" style={{ position: "absolute", left: -9999,
        width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Não preencha
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p role="status" style={{ fontSize: 16, margin: 0 }}>
        {solution ? "Verificação anti-spam pronta." :
          "Preparando verificação anti-spam acessível…"}
      </p>
    </>
  );
}
