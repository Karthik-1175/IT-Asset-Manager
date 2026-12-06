require('dotenv').config();
const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;