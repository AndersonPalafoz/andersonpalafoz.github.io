"use client";

import React from "react";

// Erro global substitui o layout inteiro: estilo autossuficiente, sem
// depender de globals.css/tokens, e respeitando o tema do aparelho.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <head>
        <style>{`
          :root { color-scheme: light dark; }
          body { margin:0; font-family:Arial,Helvetica,sans-serif; background:#F4F6FA; color:#14213D; }
          main { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:48px 24px; box-sizing:border-box; }
          .box { max-width:560px; text-align:center; }
          .kicker { color:#B5121B; font-size:16px; font-weight:900; letter-spacing:.14em; text-transform:uppercase; }
          h1 { font-size:40px; line-height:1.05; margin:16px 0 0; font-style:italic; }
          p { font-size:18px; line-height:1.6; color:#595959; }
          button { min-height:48px; margin-top:24px; border:0; border-radius:8px; background:#B5121B; color:#fff; padding:12px 22px; font-size:16px; font-weight:900; cursor:pointer; }
          button:focus-visible { outline:3px solid #7F1D1D; outline-offset:3px; }
          @media (prefers-color-scheme: dark) {
            body { background:#1F1F1F; color:#F3F4F6; }
            .kicker { color:#EF9E9E; }
            p { color:#C4C4C4; }
            button:focus-visible { outline-color:#FCA5A5; }
          }
        `}</style>
      </head>
      <body>
        <main>
          <div className="box">
            <p className="kicker">Algo deu errado</p>
            <h1>Não foi possível carregar esta página</h1>
            <p>Tente novamente. Se continuar, volte ao início e retome sua navegação.</p>
            <button type="button" onClick={() => reset()}>Tentar novamente</button>
          </div>
        </main>
      </body>
    </html>
  );
}
