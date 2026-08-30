require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');
const auditLogger = require('./middleware/audit');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(auditLogger);

app.get('/health', (req, res) => {
  res.json({ success: true, message: 'EduGestPro API en ligne' });
});

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
