const crypto = require('crypto');
const http = require('http');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3001;
const BASE_PATH = '/' + String(process.env.REALTIME_BASE_PATH || '/realtime').replace(/^\/+|\/+$/g, '');
const REALTIME_SECRET = process.env.REALTIME_SECRET || 'kevstore-realtime-change-me';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const MAX_BODY_BYTES = 64 * 1024;

function stripBasePath(rawUrl) {
  const url = String(rawUrl || '/');
  if (BASE_PATH === '/') {
    return url;
  }
  if (url === BASE_PATH) {
    return '/';
  }
  if (url.startsWith(BASE_PATH + '/') || url.startsWith(BASE_PATH + '?')) {
    return url.slice(BASE_PATH.length) || '/';
  }
  return url;
}

function isValidSecret(provided) {
  const actual = Buffer.from(String(provided || ''), 'utf8');
  const expected = Buffer.from(String(REALTIME_SECRET), 'utf8');
  if (actual.length === 0 || actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

function parseCorsOrigin(value) {
  if (!value || value === '*') {
    return '*';
  }
  const origins = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return origins.length <= 1 ? (origins[0] || '*') : origins;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', reject);
  });
}

let io;

const server = http.createServer(async (req, res) => {
  const urlPath = stripBasePath(req.url).split('?')[0];

  if (req.method === 'GET' && (urlPath === '/' || urlPath === '/health')) {
    sendJson(res, 200, {
      ok: true,
      service: 'kevstore-realtime',
      basePath: BASE_PATH,
      clients: io ? io.engine.clientsCount : 0,
      uptimeSec: Math.round(process.uptime())
    });
    return;
  }

  if (req.method === 'POST' && urlPath === '/emit') {
    if (!isValidSecret(req.headers['x-realtime-secret'])) {
      sendJson(res, 403, { ok: false, error: 'Forbidden' });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const eventName = typeof body.event === 'string' && body.event.trim()
        ? body.event.trim()
        : 'data:updated';
      const scopes = Array.isArray(body.scopes)
        ? body.scopes.map((scope) => String(scope)).filter(Boolean)
        : [];
      const payload = {
        scopes,
        version: body.version ? String(body.version) : '',
        timestamp: body.timestamp || new Date().toISOString()
      };

      io.emit(eventName, payload);
      sendJson(res, 200, {
        ok: true,
        event: eventName,
        clients: io.engine.clientsCount,
        payload
      });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message || 'Bad request' });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

// Normalisasi prefix /realtime pada HTTP request & WebSocket upgrade agar jalan
// baik saat Passenger meneruskan prefix maupun saat Passenger memotongnya.
const originalEmit = server.emit;
server.emit = function(event, req, ...rest) {
  if ((event === 'request' || event === 'upgrade') && req && typeof req.url === 'string') {
    req.url = stripBasePath(req.url);
  }
  return originalEmit.call(this, event, req, ...rest);
};

io = new Server(server, {
  path: '/socket.io',
  cors: {
    origin: parseCorsOrigin(CORS_ORIGIN),
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  let lastClientHintAt = 0;

  socket.on('ping-test', (payload) => {
    socket.emit('pong-test', {
      ok: true,
      serverTime: new Date().toISOString(),
      echo: payload || null
    });
  });

  socket.on('client:mutated', () => {
    const now = Date.now();
    if (now - lastClientHintAt < 100) {
      return;
    }
    lastClientHintAt = now;
    socket.broadcast.emit('sync:ping', {
      source: 'ws-hint',
      timestamp: new Date().toISOString()
    });
  });
});

server.listen(PORT, () => {
  console.log(`Kevstore realtime Socket.IO listening on port ${PORT} (basePath=${BASE_PATH})`);
});
