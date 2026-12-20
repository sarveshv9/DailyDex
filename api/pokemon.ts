import { useEffect, useState } from "react";

export interface PokemonApiResult {
  id: string;
  name: string;
  spriteUrl: string | null;
  speciesColorName?: string;
}

const POKEAPI_ORIGIN = "https://pokeapi.co";
const ALLOWED_SPRITE_ORIGINS = new Set([
  "https://raw.githubusercontent.com",
  "https://pokeapi.co",
]);
const REQUEST_TIMEOUT_MS = 8000;
const MAX_CACHE_ENTRIES = 200;

function isSafeHttpsUrl(rawUrl: unknown, allowedOrigins: Set<string>): rawUrl is string {
  if (typeof rawUrl !== "string" || !rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && allowedOrigins.has(parsed.origin);
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPokemonData(nameOrId: string): Promise<PokemonApiResult | null> {
  const query = nameOrId.toLowerCase().trim();
  if (!query || query.length > 64 || !/^[a-z0-9-]+$/.test(query)) {
    return null;
  }

  const res = await fetchWithTimeout(`${POKEAPI_ORIGIN}/api/v2/pokemon/${encodeURIComponent(query)}`);
  if (!res.ok) {
    throw new Error(`Pokemon not found: ${query}`);
  }

  const data = await res.json();
  if (!data || (typeof data.id !== "number" && typeof data.id !== "string") || typeof data.name !== "string") {
    throw new Error("Invalid response from PokéAPI");
  }

  const rawSprite = data.sprites?.front_default;
  const spriteUrl = isSafeHttpsUrl(rawSprite, ALLOWED_SPRITE_ORIGINS) ? rawSprite : null;

  const result: PokemonApiResult = {
    id: String(data.id),
    name: data.name.charAt(0).toUpperCase() + data.name.slice(1),
    spriteUrl,
  };

  // Validate species URL origin before fetching to avoid untrusted URL requests
  const speciesUrl = data.species?.url;
  if (isSafeHttpsUrl(speciesUrl, new Set([POKEAPI_ORIGIN]))) {
    try {
      const parsedSpecies = new URL(speciesUrl);
      if (parsedSpecies.pathname.startsWith("/api/v2/")) {
        const speciesRes = await fetchWithTimeout(parsedSpecies.toString());
        if (speciesRes.ok) {
          const speciesData = await speciesRes.json();
          if (typeof speciesData?.color?.name === "string") {
            result.speciesColorName = speciesData.color.name;
          }
        }
      }
    } catch {}
  }

  return result;
}

const pokemonCache = new Map<string, PokemonApiResult>();

function cachePokemon(key: string, value: PokemonApiResult) {
  if (pokemonCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = pokemonCache.keys().next().value;
    if (oldestKey !== undefined) {
      pokemonCache.delete(oldestKey);
    }
  }
  pokemonCache.set(key, value);
}

export function usePokemonQuery(nameOrId: string, enabled: boolean = true) {
  const normalized = nameOrId.toLowerCase().trim();
  const cached = enabled && normalized ? pokemonCache.get(normalized) || null : null;
  const [fetchedData, setFetchedData] = useState<PokemonApiResult | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!enabled || !normalized || pokemonCache.has(normalized)) {
      return;
    }

    let active = true;
    fetchPokemonData(normalized)
      .then((res) => {
        if (!active) return;
        if (res) cachePokemon(normalized, res);
        setFetchedData(res);
        setIsError(false);
      })
      .catch(() => {
        if (!active) return;
        setIsError(true);
      });

    return () => {
      active = false;
    };
  }, [normalized, enabled]);

  const data = cached || (enabled && normalized ? fetchedData : null);
  return { data, isError };
}
