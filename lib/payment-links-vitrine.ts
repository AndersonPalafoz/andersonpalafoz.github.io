/**
 * Payment Links da vitrine — registro verificado, sem URL pública.
 *
 * Conferido somente leitura na Stripe em 24/12/2026 (relatório
 * stripe-incluir): 3 Payment Links ativos, um por material pago da
 * vitrine, com os preços abaixo e `allow_promotion_codes` DESLIGADO —
 * quem compra por link não vê campo de cupom; cupom vale só no
 * checkout do site. A reauditoria do mesmo dia achou "AndersonEdu"
 * ainda em descrições/confirmação desses links, e a conexão Stripe
 * expirou antes da correção no painel.
 *
 * Por isso a vitrine NÃO publica URL de Payment Link: o pedido é pelo
 * WhatsApp e o Anderson envia o link conferido na conversa. Só entra
 * URL direta aqui depois de, com a Stripe reconectada: (1) corrigir
 * as descrições no painel, (2) reverificar produto/preço/marca de
 * cada link ativo no mesmo dia e (3) decisão dele sobre cupom no
 * link. Preço/recorrência/cupom nunca mudam sem decisão específica.
 */
export const PAYMENT_LINKS_VITRINE = [
  { slug: "workbook-present-simple", preco: "R$ 19,90" },
  { slug: "workbook-past-simple", preco: "R$ 24,90" },
  { slug: "entrevistas", preco: "R$ 29,90" },
] as const;

/** Texto único da regra do link, usado no cartão e na página do material. */
export const PAYMENT_LINK_NOTA =
  "O link de pagamento vai pelo WhatsApp, já conferido. Cupom do site não se aplica a esse link. Depois da confirmação, envio o PDF para o seu e-mail em até 1 dia útil.";
