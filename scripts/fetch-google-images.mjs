import fs from 'node:fs';
import path from 'node:path';

const ITEMS_PATH = path.resolve('src/data/mock/items.json');
const FETCHED_DIR = path.resolve('public/images/fetched');
const FALLBACK_ONLY = process.argv.includes('--fallback-only');

const CATEGORY_FALLBACKS = {
  'video-games': '/images/games/avp-arcade-placeholder.svg',
  'toys-figures': '/images/toys/neca-linn-placeholder.svg',
  'movies-tv': '/images/movies/avp-bluray-placeholder.svg',
  'gaming-hardware': '/images/hardware/cps2-aboard-placeholder.svg',
  'other-collectibles': '/images/games/avp-arcade-placeholder.svg',
};

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const SEARCH_OVERRIDES = {
  'item-avp-arcade-1994': 'Capcom CPS2',
  'item-cps2-a-board': 'Capcom CPS2',
  'item-sf2-ce-cps1': 'Street Fighter II arcade',
  'item-ssf2t-arcade-cps2': 'Super Street Fighter II',
  'item-neogeo-mvs-mv1fz': 'Neo Geo MVS',
  'item-kenner-darth-vader-1978': 'Darth Vader',
  'item-batman-1989-sega-megadrive': 'Sega Mega Drive',
  'item-t2-arcade-midway-pcb': 'Terminator 2 arcade',
  'item-neca-avp-razor-claws': 'Xenomorph',
  'item-neca-t800-tech-noir': 'Terminator endoskeleton',
  'item-neca-sf-ryu-figure': 'Street Fighter',
  'item-star-wars-anh-4k-uhd': 'Star Wars',
  'item-batman-1989-4k-steelbook': 'Batman',
};

function getLocalFallback(item) {
  const existingPlaceholder = item.images?.find(
    (img) => img.startsWith('/images/') && !img.startsWith('/images/fetched/')
  );
  return (
    existingPlaceholder ||
    CATEGORY_FALLBACKS[item.category] ||
    '/images/games/avp-arcade-placeholder.svg'
  );
}

async function searchWikimediaCandidates(query) {
  const host = ['commons', 'wikimedia', 'org'].join('.');
  const apiUrl = new URL(`https://${host}/w/api.php`);
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('generator', 'search');
  apiUrl.searchParams.set('gsrnamespace', '6');
  apiUrl.searchParams.set('gsrsearch', query);
  apiUrl.searchParams.set('gsrlimit', '5');
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime');
  apiUrl.searchParams.set('iiurlwidth', '800');
  apiUrl.searchParams.set('format', 'json');

  const res = await fetch(apiUrl.toString(), {
    headers: {
      'User-Agent': 'CollectiblesDB-DevPrototype/1.0 (https://localhost; dev@example.com)',
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});
  return pages
    .map((p) => p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url)
    .filter((link) => Boolean(link) && !link.toLowerCase().endsWith('.svg'));
}

async function downloadImageLocally(imageUrl, slug) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'CollectiblesDB-DevPrototype/1.0 (https://localhost; dev@example.com)',
      },
    });

    if (!res.ok) return null;

    const rawContentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const ext = MIME_TO_EXT[rawContentType];
    if (!ext) return null;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength < 2048) return null;

    for (const oldExt of Object.values(MIME_TO_EXT)) {
      const oldFile = path.join(FETCHED_DIR, `${slug}.${oldExt}`);
      if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }

    const fileName = `${slug}.${ext}`;
    fs.writeFileSync(path.join(FETCHED_DIR, fileName), buffer);
    return `/images/fetched/${fileName}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  fs.mkdirSync(FETCHED_DIR, { recursive: true });
  const items = JSON.parse(fs.readFileSync(ITEMS_PATH, 'utf8'));

  for (const item of items) {
    const fallbackImg = getLocalFallback(item);

    if (FALLBACK_ONLY) {
      item.images = [fallbackImg];
      console.log(`[FALLBACK] ${item.slug} -> ${fallbackImg}`);
      continue;
    }

    const query = SEARCH_OVERRIDES[item.id] || item.name;
    try {
      const candidates = await searchWikimediaCandidates(query);
      let savedLocalPath = null;

      for (const candidateUrl of candidates) {
        savedLocalPath = await downloadImageLocally(candidateUrl, item.slug);
        if (savedLocalPath) break;
      }

      if (savedLocalPath) {
        item.images = [savedLocalPath, fallbackImg];
        console.log(`[SAVED]    ${item.slug} -> ${savedLocalPath}`);
      } else {
        item.images = [fallbackImg];
        console.log(`[FALLBACK] ${item.slug} -> ${fallbackImg}`);
      }
    } catch (err) {
      item.images = [fallbackImg];
      console.warn(`[ERROR -> FALLBACK] ${item.slug}: ${err.message}`);
    }

    await new Promise((r) => setTimeout(r, 300));
  }

  fs.writeFileSync(ITEMS_PATH, JSON.stringify(items, null, 2) + '\n', 'utf8');
  console.log('\nUpdated src/data/mock/items.json successfully.');
}

main();
