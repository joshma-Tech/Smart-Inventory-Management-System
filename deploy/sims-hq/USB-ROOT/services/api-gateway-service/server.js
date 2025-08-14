import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import authRoutes from './routes/auth.routes.js';
import userBackendRoutes from './routes/user.backend.routes.js';
import logger from './middleware/logger.js';
import supplierBackendRoutes from './routes/supplier.backend.routes.js';

dotenv.config();
console.log(`🔐 JWT_SECRET loaded: ${process.env.JWT_SECRET ? '✅' : '❌ Missing!'}`);

const app = express();

app.use(cors());
app.use(express.json());
app.use(logger);

app.use('/login', authRoutes); // public
app.use('/usermanagement', userBackendRoutes); // protected
app.use('/supplier', supplierBackendRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// error handler
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 40001;
app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));