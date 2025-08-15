import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { ExchangeType } from '../types';
import { Binding } from './binding.entity';
import { Message } from './message.entity';

@Entity('exchanges')
export class Exchange {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({
    type: 'enum',
    enum: ExchangeType,
    default: ExchangeType.DIRECT,
  })
  type: ExchangeType;

  @Column({ default: true })
  durable: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Binding, (binding) => binding.exchange)
  bindings: Binding[];

  @OneToMany(() => Message, (message) => message.exchange)
  messages: Message[];
}

