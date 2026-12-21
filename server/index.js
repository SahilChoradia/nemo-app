require('dotenv').config();
const { createApp } = require('./src/app');

const port = Number(process.env.PORT) || 4000;
const app = createApp();

app.listen(port, () => {
  console.log(`Nemo API listening on port ${port}`);
});
