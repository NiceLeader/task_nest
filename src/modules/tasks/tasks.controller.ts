import {
  Controller,
  Post,
  Get,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  UseGuards,
  Logger,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, basename } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { TasksService } from './tasks.service';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@Controller('tasks')
@UseGuards(ApiKeyGuard)
export class TasksController {
  private readonly logger = new Logger(TasksController.name);

  constructor(private readonly tasksService: TasksService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, callback) => {
          const uniqueName = `${uuidv4()}${extname(file.originalname)}`;
          callback(null, uniqueName);
        },
      }),
      fileFilter: (req, file, callback) => {
        // Sanitize filename to prevent path traversal
        const sanitizedName = basename(file.originalname);
        const ext = extname(sanitizedName).toLowerCase();

        // Check for path traversal attempts
        if (file.originalname.includes('..') || file.originalname.includes('/') || file.originalname.includes('\\')) {
          return callback(
            new BadRequestException('Invalid filename'),
            false,
          );
        }

        if (ext !== '.xlsx') {
          return callback(
            new BadRequestException('Only XLSX files are allowed'),
            false,
          );
        }
        callback(null, true);
      },
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
      },
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    this.logger.log(`File uploaded: ${file.filename}`);
    const taskId = await this.tasksService.createTask(file.path);

    return {
      taskId,
      message: 'File uploaded successfully. Processing started.',
    };
  }

  @Get('status/:taskId')
  async getStatus(@Param('taskId', new ParseUUIDPipe({ version: '4' })) taskId: string) {
    const task = await this.tasksService.getTaskStatus(taskId);
    return {
      taskId: task.taskId,
      status: task.status,
      processedRows: task.processedRows,
      totalRows: task.totalRows,
      errorCount: task.errorReport?.length || 0,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
      errorMessage: task.errorMessage,
    };
  }

  @Get('report/:taskId')
  async getReport(@Param('taskId', new ParseUUIDPipe({ version: '4' })) taskId: string) {
    return this.tasksService.getTaskReport(taskId);
  }
}
