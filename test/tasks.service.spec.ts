import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { getQueueToken } from '@nestjs/bullmq';
import { TasksService, TASK_QUEUE } from '../src/modules/tasks/tasks.service';
import { Task, TaskStatus } from '../src/modules/tasks/schemas/task.schema';

describe('TasksService', () => {
  let service: TasksService;
  let mockTaskModel: any;
  let mockQueue: any;

  const createMockTaskModel = () => {
    const mockModel: any = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockResolvedValue(data),
    }));

    mockModel.findOne = jest.fn();
    mockModel.findOneAndUpdate = jest.fn();
    mockModel.exec = jest.fn();

    return mockModel;
  };

  beforeEach(async () => {
    mockTaskModel = createMockTaskModel();
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: getModelToken(Task.name),
          useValue: mockTaskModel,
        },
        {
          provide: getQueueToken(TASK_QUEUE),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createTask', () => {
    it('should create a task and add it to queue', async () => {
      const filePath = '/uploads/test.xlsx';
      const taskId = await service.createTask(filePath);

      expect(taskId).toBeDefined();
      expect(typeof taskId).toBe('string');
      expect(mockQueue.add).toHaveBeenCalledWith(
        'process-xlsx',
        expect.objectContaining({
          taskId: expect.any(String),
          filePath,
        }),
        expect.objectContaining({
          attempts: 3,
        }),
      );
    });
  });

  describe('getTaskStatus', () => {
    it('should return task when found', async () => {
      const mockTask = {
        taskId: 'test-id',
        status: TaskStatus.PENDING,
        filePath: '/test.xlsx',
      };

      mockTaskModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockTask),
      });

      const result = await service.getTaskStatus('test-id');
      expect(result).toEqual(mockTask);
    });

    it('should throw NotFoundException when task not found', async () => {
      mockTaskModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getTaskStatus('non-existent')).rejects.toThrow(
        'Task with ID non-existent not found',
      );
    });
  });

  describe('getTaskReport', () => {
    it('should return task report', async () => {
      const mockTask = {
        taskId: 'test-id',
        errorReport: [
          { row: 2, reason: 'Invalid date', suggestion: 'Fix date format' },
        ],
      };

      mockTaskModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockTask),
      });

      const result = await service.getTaskReport('test-id');

      expect(result.taskId).toBe('test-id');
      expect(result.errors).toHaveLength(1);
    });

    it('should throw NotFoundException when task not found', async () => {
      mockTaskModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.getTaskReport('non-existent')).rejects.toThrow(
        'Task with ID non-existent not found',
      );
    });
  });

  describe('updateTaskStatus', () => {
    it('should update task status', async () => {
      const mockTask = {
        taskId: 'test-id',
        status: TaskStatus.COMPLETED,
      };

      mockTaskModel.findOneAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockTask),
      });

      const result = await service.updateTaskStatus('test-id', TaskStatus.COMPLETED);
      expect(result?.status).toBe(TaskStatus.COMPLETED);
    });
  });
});
