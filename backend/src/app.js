const express = require('express');
const cors = require('cors');
const { trustProxy, uploadDir, corsOrigins } = require('./config/env');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', trustProxy);
app.use(cors({ origin: corsOrigins.length ? corsOrigins : true }));
app.use(express.json({ limit: '1mb' }));

app.use('/uploads', express.static(uploadDir, {
  index: false,
  setHeaders: (res) => {
    res.set('X-Content-Type-Options', 'nosniff');
  },
}));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/app', require('./routes/app'));
app.use((req, res) => res.status(404).json({ message: 'Ийм хаяг олдсонгүй.' }));
app.use(require('./middleware/errors'));

module.exports = app;
