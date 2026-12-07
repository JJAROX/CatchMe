require('dotenv').config({ quiet: true });
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

if (process.env.NODE_ENV !== 'test') {
  pool.query('SELECT NOW()')
    .then(() => console.log('Sukces: Połączono z bazą PostgreSQL.'))
    .catch((err) => console.error('Błąd połączenia z bazą PostgreSQL:', err.stack));
}

module.exports = pool;

