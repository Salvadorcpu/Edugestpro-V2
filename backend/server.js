const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`EduGestPro API demarree sur le port ${PORT}`);
});
