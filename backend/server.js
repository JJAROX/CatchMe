const app = require('./app');
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Serwer CatchMe API działa na http://localhost:${PORT}`);
  });
}

module.exports = app;
