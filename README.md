# RabbitMQ Clone

A RabbitMQ-like message broker built with NestJS, PostgreSQL, and Redis.

## Architecture

This project implements a distributed message broker with the following components:

- **Gateway Service**: HTTP/WebSocket API for publishing and consuming messages
- **Broker Core**: Message routing, persistence, and queue management
- **Delivery Service**: Message delivery to consumers with retry logic
- **Admin API**: Management interface for exchanges, queues, and monitoring
- **Shared Library**: Common entities, types, and utilities

## Features

- **Exchange Types**: Direct, Topic, and Fanout routing
- **Message Durability**: Persistent storage in PostgreSQL
- **Fast Queuing**: Redis-based message queuing with sorted sets
- **Retry Logic**: Exponential backoff with Dead Letter Queue (DLQ) support
- **At-least-once Delivery**: Message acknowledgment system
- **Deduplication**: Prevent duplicate message processing
- **Monitoring**: Prometheus metrics and Grafana dashboards
- **WebSocket Support**: Real-time message consumption
- **Authentication**: JWT-based security

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

### Using Docker Compose (Recommended)

1. Clone the repository:
```bash
git clone <repository-url>
cd rabbit-clone
```

2. Start all services:
```bash
docker-compose up -d
```

3. Wait for all services to be healthy:
```bash
docker-compose ps
```

### Services and Ports

- **Gateway API**: http://localhost:3001
- **Broker Core**: http://localhost:3002  
- **Delivery Service**: http://localhost:3003
- **Admin API**: http://localhost:3004
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379
- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3000 (admin/admin)

## API Usage

### Publishing Messages

```bash
# Create an exchange
curl -X POST http://localhost:3004/v1/exchanges \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test-exchange",
    "type": "direct",
    "durable": true
  }'

# Create a queue
curl -X POST http://localhost:3004/v1/queues \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test-queue",
    "durable": true
  }'

# Create a binding
curl -X POST http://localhost:3004/v1/bindings \
  -H "Content-Type: application/json" \
  -d '{
    "exchangeName": "test-exchange",
    "queueName": "test-queue",
    "routingKey": "test.key"
  }'

# Publish a message
curl -X POST http://localhost:3001/v1/publish \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-jwt-token" \
  -d '{
    "exchange": "test-exchange",
    "routingKey": "test.key",
    "payload": {"message": "Hello World!"},
    "headers": {"source": "api"}
  }'
```

### WebSocket Consumer

```javascript
const io = require('socket.io-client');

const socket = io('http://localhost:3001', {
  auth: {
    token: 'your-jwt-token'
  }
});

// Subscribe to a queue
socket.emit('subscribe', {
  queueName: 'test-queue',
  prefetch: 1
});

// Handle messages
socket.on('message', (message) => {
  console.log('Received:', message);
  
  // Acknowledge the message
  socket.emit('ack', {
    deliveryTag: message.deliveryTag
  });
});
```

## Development

### Local Development Setup

1. Install dependencies:
```bash
npm install
```

2. Start PostgreSQL and Redis:
```bash
docker-compose up postgres redis -d
```

3. Copy environment file:
```bash
cp env.example .env
```

4. Run database migrations:
```bash
# Connect to PostgreSQL and run the migration script
psql -h localhost -U postgres -d rabbit_clone -f libs/shared/src/database/migrations/001-initial.sql
```

5. Start services in development mode:
```bash
# Terminal 1 - Broker Core
npm run start:broker-core

# Terminal 2 - Gateway
npm run start:gateway

# Terminal 3 - Delivery Service
npm run start:delivery

# Terminal 4 - Admin API
npm run start:admin-api
```

### Building the Project

```bash
# Build all applications
npm run build

# Build specific application
npm run build:gateway
npm run build:broker-core
npm run build:delivery
npm run build:admin-api
```

## Monitoring

### Prometheus Metrics

Access Prometheus at http://localhost:9090 to query metrics:

- `rabbit_clone_exchanges_total` - Total exchanges
- `rabbit_clone_queues_total` - Total queues  
- `rabbit_clone_messages_enqueued` - Enqueued messages
- `rabbit_clone_messages_in_flight` - In-flight messages
- `rabbit_clone_consumers_active` - Active consumers

### Grafana Dashboards

1. Access Grafana at http://localhost:3000
2. Login with admin/admin
3. Import dashboards from the monitoring/grafana/dashboards directory

### Admin API Endpoints

- `GET /v1/metrics` - Overall system metrics
- `GET /v1/queues/{name}/stats` - Queue statistics
- `GET /v1/queues/{name}/peek` - Peek messages in queue
- `POST /v1/queues/{name}/purge` - Purge queue
- `POST /v1/queues/{name}/requeue` - Requeue messages

## Message Flow

1. **Publish**: Client sends message to Gateway → Broker Core routes to queues → Stored in PostgreSQL + Redis
2. **Deliver**: Delivery Service polls Redis → Finds ready messages → Pushes to consumers via Gateway WebSocket
3. **Acknowledge**: Consumer sends ack/nack → Updates message state → Handles retries/DLQ

## Configuration

### Environment Variables

See `env.example` for all available configuration options.

### Queue Configuration

```javascript
{
  "name": "my-queue",
  "durable": true,          // Survive broker restart
  "exclusive": false,       // Not exclusive to one connection
  "autoDelete": false,      // Don't delete when unused
  "maxLength": 1000,        // Max messages in queue
  "maxBytes": 1048576,      // Max queue size in bytes
  "dlqName": "my-queue-dlq" // Dead letter queue name
}
```

### Exchange Types

- **Direct**: Routes messages with exact routing key match
- **Topic**: Routes messages with pattern matching (wildcards: * and #)
- **Fanout**: Routes messages to all bound queues (ignores routing key)

## License

This project is licensed under the UNLICENSED license.