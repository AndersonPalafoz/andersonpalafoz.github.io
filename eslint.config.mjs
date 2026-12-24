import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    // Módulos gerados em base64 (logo aprovada; binários dos pilotos): o parser estoura
    // a pilha nas concatenações longas; conteúdo é dado, não código.
    ignores: ["lib/brand-data/**", "lib/pilotos-midia-binarios/**"],
  },
];

export default eslintConfig;
