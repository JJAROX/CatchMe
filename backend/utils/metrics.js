const client = require('prom-client');
const { sendAlert } = require('./alerter');

const register = new client.Registry();
register.setDefaultLabels({ app: 'catchme-api' });

if (process.env.NODE_ENV !== 'test') {
  client.collectDefaultMetrics({ register });
}

const httpRequestsTotal = new client.Counter({
  name: 'catchme_http_requests_total',
  help: 'Łączna liczba obsłużonych żądań HTTP',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'catchme_http_request_duration_seconds',
  help: 'Czas odpowiedzi żądań HTTP w sekundach',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2],
  registers: [register],
});

const httpErrorsTotal = new client.Counter({
  name: 'catchme_http_errors_total',
  help: 'Liczba błędów HTTP 4xx i 5xx',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

function metricsMiddleware(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route ? req.route.path : req.path;
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSec);

    if (res.statusCode >= 400) {
      httpErrorsTotal.inc(labels);
    }

    if (durationSec > 1.5 && route !== '/api/metrics') {
      sendAlert({
        severity: 'WARNING',
        title: 'Wysoka latencja endpointu (> 1.5s)',
        details: { method: req.method, route, durationSec: Number(durationSec.toFixed(3)) },
      });
    }
  });

  next();
}

async function metricsHandler(req, res) {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
}

module.exports = {
  register,
  metricsMiddleware,
  metricsHandler,
};