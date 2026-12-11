const { PORT } = require('./config');
const { Store } = require('./data/store');
const { createApp } = require('./app');

const store = new Store();
const app = createApp(store);

app.listen(PORT, () => {
  console.log(`LostLens backend listening on http://localhost:${PORT}`);
});
