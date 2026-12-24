import nextConfig from "eslint-config-next";

const eslintConfig = [
  ...nextConfig,
  {
    // Módulos gerados com PNG em base64 (logo aprovada): o parser estoura
    // a pilha nas concatenações longas; conteúdo é dado, não código.
    ignores: ["lib/brand-data/**"],
  },
];

export default eslintConfig;
