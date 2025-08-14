import { Kafka } from 'kafkajs';
import { config } from '../config/index.js';

const kafka = new Kafka({ clientId: 'product-service', brokers: config.kafkaBrokers });
const producer = kafka.producer();

export async function startKafka() {
  await producer.connect();
  console.log('✅ Kafka connected (product-service)');
}

export async function emit(topic, payload) {
  await producer.send({ topic, messages: [{ value: JSON.stringify(payload) }] });
}
