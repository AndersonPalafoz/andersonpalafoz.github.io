/**
 * Geoapify (cadastro + chave): DESLIGADO atrás do gate. Uso previsto:
 * completar endereço de aula presencial. Payload mínimo: só o texto
 * digitado, com viés para Salvador (cidade pública do serviço) — nunca
 * localização do aparelho do aluno. Crédito OSM + Geoapify obrigatório
 * no plano gratuito.
 */
import { fetchJsonCached, cleanText } from "./http.ts";
import { keyedEnabled, providerKey, type Env } from "./config.ts";

export const GEO_ATTRIBUTION =
  "Endereços: © OpenStreetMap contributors, via Geoapify.";

export type AddressSuggestion = {
  label: string; lat: number; lon: number; attribution: string;
};

export function parseGeoapify(payload: unknown): AddressSuggestion[] {
  const features = (payload as any)?.features;
  if (!Array.isArray(features)) return [];
  return features.slice(0, 5).flatMap((f: any) => {
    const label = cleanText(f?.properties?.formatted, 200);
    const lat = Number(f?.properties?.lat);
    const lon = Number(f?.properties?.lon);
    if (!label || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    return [{ label, lat, lon, attribution: GEO_ATTRIBUTION }];
  });
}

export async function autocompleteAddress(
  text: string,
  opts: { fetchImpl?: typeof fetch; env?: Env } = {},
): Promise<AddressSuggestion[]> {
  const q = cleanText(text, 120);
  if (q.length < 4 || !keyedEnabled("geoapify", opts.env)) return [];
  const key = providerKey("geoapify", opts.env)!;
  const payload = await fetchJsonCached(
    `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}` +
    `&lang=pt&limit=5&bias=proximity:-38.5014,-12.9714`,
    { ttlMs: 24 * 3600_000, fetchImpl: opts.fetchImpl,
      headers: { "x-api-key": key } }); // header, nunca URL/log/cliente
  return parseGeoapify(payload);
}
