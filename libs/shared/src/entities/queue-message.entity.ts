import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Queue } from './queue.entity';
import { Message } from './message.entity';
import { MessageState } from '../types';

@Entity('queue_messages')
@Index(['queueId', 'state'])
@Index(['queueId', 'availableAt'])
export class QueueMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  queueId: string;

  @Column()
  messageId: string;

  @Column({
    type: 'enum',
    enum: MessageState,
    default: MessageState.ENQUEUED,
  })
  state: MessageState;

  @Column({ nullable: true })
  availableAt: Date;

  @Column({ default: 0 })
  attempts: number;

  @Column({ nullable: true })
  lastError: string;

  @Column({ nullable: true })
  partitionKey: string;

  @Column({ nullable: true })
  deliveryTag: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Queue, (queue) => queue.queueMessages)
  @JoinColumn({ name: 'queueId' })
  queue: Queue;

  @ManyToOne(() => Message, (message) => message.queueMessages)
  @JoinColumn({ name: 'messageId' })
  message: Message;
}

