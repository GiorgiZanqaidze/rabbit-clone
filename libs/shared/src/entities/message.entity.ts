import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { Exchange } from './exchange.entity';
import { QueueMessage } from './queue-message.entity';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  exchangeId: string;

  @Column('jsonb')
  payload: any;

  @Column('jsonb', { nullable: true })
  headers: Record<string, any>;

  @Column({ nullable: true })
  routingKey: string;

  @Column({ nullable: true })
  messageKey: string;

  @Column({ nullable: true })
  @Index()
  dedupKey: string;

  @Column({ nullable: true })
  ttlMs: number;

  @Column({ nullable: true })
  deliverAfterAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => Exchange, (exchange) => exchange.messages)
  @JoinColumn({ name: 'exchangeId' })
  exchange: Exchange;

  @OneToMany(() => QueueMessage, (queueMessage) => queueMessage.message)
  queueMessages: QueueMessage[];
}

