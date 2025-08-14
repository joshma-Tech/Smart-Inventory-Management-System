import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import routes from './routes/index.js';
import { config } from './config/index.js';
import { startKafka } from './utils/kafka.js';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

// route mount
app.use('/api', routes);

// start
(async () => {
  try {
    await startKafka();
    app.listen(config.port, () => console.log(`🚀 product-service on ${config.port}`));
  } catch (e) {
    console.error('Startup failure:', e);
    process.exit(1);
  }
})();
