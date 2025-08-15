import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Exchange } from './exchange.entity';
import { Queue } from './queue.entity';

@Entity('bindings')
@Index(['exchangeId', 'queueId', 'routingKey'], { unique: true })
export class Binding {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  exchangeId: string;

  @Column()
  queueId: string;

  @Column()
  routingKey: string;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => Exchange, (exchange) => exchange.bindings)
  @JoinColumn({ name: 'exchangeId' })
  exchange: Exchange;

  @ManyToOne(() => Queue, (queue) => queue.bindings)
  @JoinColumn({ name: 'queueId' })
  queue: Queue;
}

