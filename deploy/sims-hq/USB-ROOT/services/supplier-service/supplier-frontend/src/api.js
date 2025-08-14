import axios from 'axios';
export default axios.create({ baseURL: 'http://localhost:40001', timeout: 8000 });