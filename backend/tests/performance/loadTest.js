const http = require('http');
const autocannon = require('autocannon');

const DEFAULT_URL = 'http://localhost:3000/api/health';
const TARGET_URL = process.env.PERF_URL || DEFAULT_URL;
const CONNECTIONS = Number(process.env.PERF_CONNECTIONS) || 50;
const DURATION_SECONDS = Number(process.env.PERF_DURATION) || 12;
const AUTH_TOKEN = process.env.PERF_AUTH_TOKEN || '';

function checkEndpointReachable(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 1000 }, (res) => {
      res.resume();
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function startEphemeralServer() {
  return new Promise((resolve, reject) => {
    process.env.NODE_ENV = 'test';
    const app = require('../../app');
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${port}/api/health`,
      });
    });
    server.on('error', reject);
  });
}

function runAutocannon(url) {
  const headers = {};
  if (AUTH_TOKEN) {
    headers.Authorization = `Bearer ${AUTH_TOKEN}`;
  }

  return new Promise((resolve, reject) => {
    const instance = autocannon(
      {
        url,
        method: 'GET',
        connections: CONNECTIONS,
        duration: DURATION_SECONDS,
        headers,
      },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );

    autocannon.track(instance, { renderProgressBar: true, renderResultsTable: false });
  });
}

async function main() {
  let effectiveUrl = TARGET_URL;
  let localServer = null;

  const isReachable = await checkEndpointReachable(TARGET_URL);

  if (!isReachable) {
    if (process.env.PERF_URL) {
      console.error(`\n[BŁĄD] Nie można połączyć się ze wskazanym adresem: ${TARGET_URL}`);
      console.error('Upewnij się, że serwer CatchMe backend działa (np. npm start).\n');
      process.exit(1);
    }

    console.log(
      `\n[INFO] Serwer nie nasłuchuje pod ${TARGET_URL} — uruchamiam lokalną instancję Express na czas testu...`
    );
    const started = await startEphemeralServer();
    localServer = started.server;
    effectiveUrl = started.url;
  }

  console.log('\n===============================================================');
  console.log('       CatchMe API — TEST WYDAJNOŚCIOWY (Load Test)');
  console.log('===============================================================');
  console.log(`Endpoint docelowy : GET ${effectiveUrl}`);
  console.log(`Połączenia (VU)   : ${CONNECTIONS} równoczesnych`);
  console.log(`Czas trwania      : ${DURATION_SECONDS} s`);
  console.log('===============================================================\n');

  try {
    const result = await runAutocannon(effectiveUrl);

    const p95 = result.latency.p95 ?? result.latency.p97_5;
    const p95Label = result.latency.p95 !== undefined ? 'p95' : 'p97.5';
    const throughputMB = (result.throughput.average / (1024 * 1024)).toFixed(2);
    const hasFailures = result['5xx'] > 0 || result.errors > 0 || result.timeouts > 0;

    console.log('\n==================== PODSUMOWANIE WYNIKÓW =====================');
    console.log(`Łączna liczba żądań   : ${result.requests.total}`);
    console.log(`Średnie RPS (req/s)   : ${result.requests.average.toFixed(2)} req/s`);
    console.log(`Maksymalne RPS        : ${result.requests.max} req/s`);
    console.log('---------------------------------------------------------------');
    console.log(`Czas odpowiedzi (avg) : ${result.latency.average.toFixed(2)} ms`);
    console.log(`Mediana (p50)         : ${result.latency.p50} ms`);
    console.log(`Percentyl (p90)       : ${result.latency.p90} ms`);
    console.log(`Percentyl (${p95Label.padEnd(5)})     : ${p95} ms`);
    console.log(`Percentyl (p99)       : ${result.latency.p99} ms`);
    console.log(`Maksymalny czas (max) : ${result.latency.max} ms`);
    console.log('---------------------------------------------------------------');
    console.log(`Kody HTTP 2xx         : ${result['2xx']}`);
    console.log(`Kody HTTP 4xx         : ${result['4xx']}`);
    console.log(`Kody HTTP 5xx         : ${result['5xx']}`);
    console.log(`Błędy sieciowe        : ${result.errors}`);
    console.log(`Timeouts              : ${result.timeouts}`);
    console.log(`Przepustowość         : ${throughputMB} MB/s`);
    console.log('===============================================================');
    console.log(
      `STATUS TESTU          : ${hasFailures ? 'FAIL (wykryto błędy 5xx / timeouty)' : 'PASS (0 błędów 5xx i 0 timeoutów)'}`
    );
    console.log('===============================================================\n');

    if (localServer) {
      await new Promise((resolve) => localServer.close(resolve));
    }

    process.exit(hasFailures ? 1 : 0);
  } catch (err) {
    console.error('Błąd podczas wykonywania testu wydajnościowego:', err);
    if (localServer) {
      await new Promise((resolve) => localServer.close(resolve));
    }
    process.exit(1);
  }
}

main();
