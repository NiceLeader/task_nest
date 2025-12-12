import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ReservationsService } from '../src/modules/reservations/reservations.service';
import {
  Reservation,
  ReservationStatus,
} from '../src/modules/reservations/schemas/reservation.schema';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let mockReservationModel: any;

  beforeEach(async () => {
    mockReservationModel = {
      new: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn(),
      deleteOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        {
          provide: getModelToken(Reservation.name),
          useValue: {
            ...mockReservationModel,
            new: jest.fn().mockImplementation((data) => ({
              ...data,
              save: jest.fn().mockResolvedValue(data),
            })),
          },
        },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findByReservationId', () => {
    it('should return reservation when found', async () => {
      const mockReservation = {
        reservationId: '12345',
        guestName: 'Jan Kowalski',
        status: ReservationStatus.OCZEKUJACA,
        checkInDate: new Date('2024-05-01'),
        checkOutDate: new Date('2024-05-07'),
      };

      mockReservationModel.findOne = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockReservation),
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ReservationsService,
          {
            provide: getModelToken(Reservation.name),
            useValue: mockReservationModel,
          },
        ],
      }).compile();

      const testService = module.get<ReservationsService>(ReservationsService);
      const result = await testService.findByReservationId('12345');

      expect(result).toEqual(mockReservation);
      expect(mockReservationModel.findOne).toHaveBeenCalledWith({
        reservationId: '12345',
      });
    });

    it('should return null when not found', async () => {
      mockReservationModel.findOne = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ReservationsService,
          {
            provide: getModelToken(Reservation.name),
            useValue: mockReservationModel,
          },
        ],
      }).compile();

      const testService = module.get<ReservationsService>(ReservationsService);
      const result = await testService.findByReservationId('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update reservation', async () => {
      const updatedReservation = {
        reservationId: '12345',
        guestName: 'Jan Kowalski',
        status: ReservationStatus.ZREALIZOWANA,
        checkInDate: new Date('2024-05-01'),
        checkOutDate: new Date('2024-05-07'),
      };

      mockReservationModel.findOneAndUpdate = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(updatedReservation),
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ReservationsService,
          {
            provide: getModelToken(Reservation.name),
            useValue: mockReservationModel,
          },
        ],
      }).compile();

      const testService = module.get<ReservationsService>(ReservationsService);
      const result = await testService.update('12345', {
        status: ReservationStatus.ZREALIZOWANA,
      });

      expect(result).toEqual(updatedReservation);
      expect(mockReservationModel.findOneAndUpdate).toHaveBeenCalledWith(
        { reservationId: '12345' },
        { status: ReservationStatus.ZREALIZOWANA },
        { new: true },
      );
    });
  });

  describe('delete', () => {
    it('should delete reservation and return true', async () => {
      mockReservationModel.deleteOne = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ReservationsService,
          {
            provide: getModelToken(Reservation.name),
            useValue: mockReservationModel,
          },
        ],
      }).compile();

      const testService = module.get<ReservationsService>(ReservationsService);
      const result = await testService.delete('12345');

      expect(result).toBe(true);
    });

    it('should return false when reservation not found', async () => {
      mockReservationModel.deleteOne = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      });

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ReservationsService,
          {
            provide: getModelToken(Reservation.name),
            useValue: mockReservationModel,
          },
        ],
      }).compile();

      const testService = module.get<ReservationsService>(ReservationsService);
      const result = await testService.delete('non-existent');

      expect(result).toBe(false);
    });
  });
});
