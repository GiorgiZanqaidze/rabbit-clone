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

@Entity('consumers')
@Index(['queueId', 'clientId'], { unique: true })
export class Consumer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  queueId: string;

  @Column()
  clientId: string;

  @Column({ default: 1 })
  prefetch: number;

  @Column({ nullable: true })
  lastHeartbeatAt: Date;

  @Column({ default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @ManyToOne(() => Queue, (queue) => queue.consumers)
  @JoinColumn({ name: 'queueId' })
  queue: Queue;
}

