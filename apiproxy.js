const TARGET = 'https://desmond9527-openlist.hf.space';

const SKIP_REQ_HEADERS = new Set([
  'host', 'connection', 'keep-alive', 'transfer-encoding',
  'te', 'trailer', 'upgrade', 'proxy-authorization',
  'proxy-connection', 'x-vercel-id', 'x-vercel-trace',
  'x-vercel-ip-country', 'x-vercel-ip-city',
  'x-vercel-ip-latitude', 'x-vercel-ip-longitude',
  'x-vercel-ip-timezone', 'x-vercel-proxied-for',
  'x-vercel-forwarded-for', 'x-real-ip',
  'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-for',
  'x-middleware-prefetch', 'x-matched-path',
]);

const SKIP_RES_HEADERS = new Set([
  'transfer-encoding', 'content-encoding', 'connection',
  'keep-alive', 'content-length',
]);

export const config = {
  api: { bodyParser: false },
};

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  try {
    const targetUrl = TARGET + req.url;

    // 过滤请求头
    const headers = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (!SKIP_REQ_HEADERS.has(key.toLowerCase())) {
        headers[key] = value;
      }
    }
    headers['host'] = new URL(TARGET).host;
    headers['origin'] = TARGET;
    headers['referer'] = TARGET + '/';

    // 获取请求体
    const body = req.method !== 'GET' && req.method !== 'HEAD'
      ? await getRawBody(req)
      : undefined;

    // 转发请求
    const response = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: 'manual',
    });

    // 过滤响应头
    for (const [key, value] of response.headers.entries()) {
      if (!SKIP_RES_HEADERS.has(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    }

    res.status(response.status);

    // 处理流式响应
    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
    res.end();
  } catch (error) {
    res.status(500).json({ error: 'Proxy error', message: error.message });
  }
}
