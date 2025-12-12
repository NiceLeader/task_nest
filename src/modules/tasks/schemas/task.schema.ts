import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TaskDocument = Task & Document;

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export interface ErrorReportItem {
  row: number;
  reason: string;
  suggestion: string;
}

@Schema({ timestamps: true })
export class Task {
  @Prop({ required: true, unique: true })
  taskId: string;

  createdAt?: Date;

  @Prop({ required: true })
  filePath: string;

  @Prop({ required: true, enum: TaskStatus, default: TaskStatus.PENDING })
  status: TaskStatus;

  @Prop({ type: [Object], default: [] })
  errorReport: ErrorReportItem[];

  @Prop({ default: 0 })
  processedRows: number;

  @Prop({ default: 0 })
  totalRows: number;

  @Prop()
  completedAt?: Date;

  @Prop()
  errorMessage?: string;
}

export const TaskSchema = SchemaFactory.createForClass(Task);
