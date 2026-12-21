require('dotenv').config();
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const SQLiteSessionStore = require('./src/session-store');
const { initializeUsers } = require('./src/db');
const api = require('./src/routes/api');

const app = express();
const port = Number(process.env.PORT || 3000);
const sessionSecret = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === 'production' && (!sessionSecret || sessionSecret.length < 32)) {
  throw new Error('Production requires a SESSION_SECRET with at least 32 characters.');
}
const dataDir = path.resolve('./data');
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './storage/uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", 'data:'], mediaSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"]
} } }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(session({
  store: new SQLiteSessionStore(),
  name: 'universe.sid',
  secret: sessionSecret || 'development-only-change-this-session-secret-now',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 12 * 60 * 60 * 1000 }
}));
app.use('/api', api);
app.use('/music', (req,res,next) => {
  if (req.path === '/availability') return next();
  if (!req.session.user) return res.sendStatus(401);
  next();
});
app.get('/music/availability', (_req,res) => {
  res.json({ available: fs.existsSync(path.join(__dirname, 'public', 'music', 'Pag-ibig ng Ikaw at Ako - Earl Agustin (Visualizer).mp3')) });
});
app.get('/music/our-song.mp3', (req, res) => {
  const song = path.join(__dirname, 'public', 'music', 'Pag-ibig ng Ikaw at Ako - Earl Agustin (Visualizer).mp3');
  if (!fs.existsSync(song)) return res.status(404).end();
  res.type('audio/mpeg').sendFile(song);
});
app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html', maxAge: 0 }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public/index.html')));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'That file is over the upload size limit.' });
  if (err.name === 'MulterError' || err.message?.startsWith('Use JPG')) return res.status(400).json({ error: err.message });
  res.status(err.status || 500).json({ error: err.message || 'Something went wrong.' });
});

initializeUsers().then(() => app.listen(port, () => console.log(`Neil 8 Tino is ready at http://localhost:${port}`)))
  .catch(error => { console.error(error); process.exit(1); });
