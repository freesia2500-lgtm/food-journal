import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const envFile = join(root, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
}

const mapKey = process.env.KAKAO_MAP_JAVASCRIPT_KEY || '';
const restKey = process.env.KAKAO_LOCAL_REST_API_KEY || '';
const port = Number(process.env.PORT) || 8000;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };

function json(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(data));
}

function errorMessage(status) {
  if (status === 401 || status === 403) return 'Kakao REST 키가 유효하지 않거나 Local API 사용 설정이 필요합니다.';
  if (status === 429) return 'Kakao API 요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.';
  return 'Kakao 장소 검색 API 요청에 실패했습니다.';
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (req.method !== 'GET') return json(res, 405, { message: 'GET 요청만 지원합니다.' });

  if (url.pathname === '/api/config') {
    return json(res, 200, { serverAvailable: true, mapConfigured: Boolean(mapKey), mapKey: mapKey || null, searchConfigured: Boolean(restKey) });
  }

  if (url.pathname === '/api/places') {
    if (!restKey) return json(res, 503, { message: 'Kakao 장소 검색 REST 키가 설정되지 않았습니다.' });
    const query = (url.searchParams.get('query') || '').trim().slice(0, 80);
    const x = Number(url.searchParams.get('x'));
    const y = Number(url.searchParams.get('y'));
    const requestedRadius = Number(url.searchParams.get('radius') || 5000);
    if (!query) return json(res, 400, { message: '검색할 음식 종류를 입력해 주세요.' });
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < -180 || x > 180 || y < -90 || y > 90) return json(res, 400, { message: '지도 중심 좌표가 올바르지 않습니다.' });
    if (!Number.isFinite(requestedRadius) || requestedRadius < 0 || requestedRadius > 20000) return json(res, 400, { message: '검색 반경은 0~20,000m 범위로 지정해 주세요.' });

    const params = new URLSearchParams({ query, category_group_code: 'FD6', x: String(x), y: String(y), radius: String(Math.round(requestedRadius)), sort: 'distance', size: '15' });
    try {
      const upstream = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?${params}`, {
        headers: { Authorization: `KakaoAK ${restKey}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(12000)
      });
      if (!upstream.ok) return json(res, upstream.status === 429 ? 429 : 502, { message: errorMessage(upstream.status) });
      const payload = await upstream.json();
      const places = (payload.documents || []).map(place => ({
        id: place.id,
        name: place.place_name,
        category: place.category_name,
        address: place.address_name,
        roadAddress: place.road_address_name,
        lat: place.y,
        lng: place.x,
        distance: place.distance,
        phone: place.phone,
        placeUrl: place.place_url
      }));
      return json(res, 200, { places, totalCount: payload.meta?.total_count ?? places.length });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      return json(res, 502, { message: timedOut ? 'Kakao API 응답 시간이 초과됐습니다.' : 'Kakao API에 연결할 수 없습니다.' });
    }
  }

  const requestedPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const fileName = requestedPath.replace(/^\/+/, '');
  if (!['index.html', 'app.js', 'styles.css', 'README.md'].includes(fileName)) return json(res, 404, { message: '파일을 찾을 수 없습니다.' });
  try {
    const contents = await readFile(join(root, fileName));
    res.writeHead(200, { 'content-type': mime[extname(fileName)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' });
    res.end(contents);
  } catch {
    json(res, 404, { message: '파일을 찾을 수 없습니다.' });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`한입 프로토타입: http://localhost:${port}`);
  console.log(`Kakao 지도 키: ${mapKey ? '설정됨' : '미설정'} · 장소 검색 REST 키: ${restKey ? '설정됨' : '미설정'}`);
});
