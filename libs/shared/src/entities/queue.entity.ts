import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Binding } from './binding.entity';
import { QueueMessage } from './queue-message.entity';
import { Consumer } from './consumer.entity';

@Entity('queues')
export class Queue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ default: true })
  durable: boolean;

  @Column({ default: false })
  exclusive: boolean;

  @Column({ default: false })
  autoDelete: boolean;

  @Column({ nullable: true })
  maxLength: number;

  @Column({ nullable: true })
  maxBytes: number;

  @Column({ nullable: true })
  dlqQueueId: string;

  @ManyToOne(() => Queue, { nullable: true })
  @JoinColumn({ name: 'dlqQueueId' })
  dlqQueue: Queue;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Binding, (binding) => binding.queue)
  bindings: Binding[];

  @OneToMany(() => QueueMessage, (queueMessage) => queueMessage.queue)
  queueMessages: QueueMessage[];

  @OneToMany(() => Consumer, (consumer) => consumer.queue)
  consumers: Consumer[];
}

