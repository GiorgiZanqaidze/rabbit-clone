-- Create exchanges table
CREATE TABLE exchanges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) UNIQUE NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'direct' CHECK (type IN ('direct', 'topic', 'fanout')),
    durable BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create queues table
CREATE TABLE queues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) UNIQUE NOT NULL,
    durable BOOLEAN NOT NULL DEFAULT true,
    exclusive BOOLEAN NOT NULL DEFAULT false,
    auto_delete BOOLEAN NOT NULL DEFAULT false,
    max_length INTEGER,
    max_bytes BIGINT,
    dlq_queue_id UUID REFERENCES queues(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create bindings table
CREATE TABLE bindings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exchange_id UUID NOT NULL REFERENCES exchanges(id) ON DELETE CASCADE,
    queue_id UUID NOT NULL REFERENCES queues(id) ON DELETE CASCADE,
    routing_key VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(exchange_id, queue_id, routing_key)
);

-- Create messages table
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exchange_id UUID NOT NULL REFERENCES exchanges(id) ON DELETE CASCADE,
    payload JSONB NOT NULL,
    headers JSONB,
    routing_key VARCHAR(255),
    message_key VARCHAR(255),
    dedup_key VARCHAR(255),
    ttl_ms INTEGER,
    deliver_after_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create queue_messages table
CREATE TABLE queue_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    queue_id UUID NOT NULL REFERENCES queues(id) ON DELETE CASCADE,
    message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    state VARCHAR(20) NOT NULL DEFAULT 'enqueued' CHECK (state IN ('enqueued', 'in_flight', 'acked', 'dead')),
    available_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    partition_key VARCHAR(255),
    delivery_tag VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create consumers table
CREATE TABLE consumers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    queue_id UUID NOT NULL REFERENCES queues(id) ON DELETE CASCADE,
    client_id VARCHAR(255) NOT NULL,
    prefetch INTEGER NOT NULL DEFAULT 1,
    last_heartbeat_at TIMESTAMP WITH TIME ZONE,
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(queue_id, client_id)
);

-- Create indexes for performance
CREATE INDEX idx_messages_dedup_key ON messages(dedup_key) WHERE dedup_key IS NOT NULL;
CREATE INDEX idx_messages_exchange_routing ON messages(exchange_id, routing_key);
CREATE INDEX idx_queue_messages_queue_state ON queue_messages(queue_id, state);
CREATE INDEX idx_queue_messages_available_at ON queue_messages(queue_id, available_at) WHERE state = 'enqueued';
CREATE INDEX idx_bindings_exchange_routing ON bindings(exchange_id, routing_key);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_queue_messages_updated_at BEFORE UPDATE ON queue_messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_consumers_updated_at BEFORE UPDATE ON consumers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

