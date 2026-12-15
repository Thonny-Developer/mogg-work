const http = require('node:http');

const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Запросы /api идут через сам Metro. Телефон уже видит этот адрес, поэтому API доступен и в Wi-Fi, и через --tunnel.
const target = new URL(process.env.API_PROXY ?? 'http://127.0.0.1:4000');

config.server.enhanceMiddleware = (metro) => (req, res, next) => {
  if (!req.url.startsWith('/api/')) return metro(req, res, next);
  const upstream = http.request(
    { hostname: target.hostname, port: target.port, path: req.url, method: req.method, headers: { ...req.headers, host: target.host } },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ code: 'offline', message: 'Бэкенд не запущен. Поднимите его командой docker compose up.' }));
  });
  req.pipe(upstream);
};

module.exports = config;
