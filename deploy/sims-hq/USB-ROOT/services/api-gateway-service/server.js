import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import logger from './middleware/logger.js';

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());
app.use(logger); // optional logger

app.use('/login', authRoutes); // route starts here

const PORT = process.env.PORT || 40001;
app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));