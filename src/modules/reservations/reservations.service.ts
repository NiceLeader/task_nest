import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Reservation,
  ReservationDocument,
  ReservationStatus,
} from './schemas/reservation.schema';

export interface CreateReservationData {
  reservationId: string;
  guestName: string;
  status: ReservationStatus;
  checkInDate: Date;
  checkOutDate: Date;
}

export interface UpdateReservationData {
  guestName?: string;
  status?: ReservationStatus;
  checkInDate?: Date;
  checkOutDate?: Date;
}

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    @InjectModel(Reservation.name)
    private reservationModel: Model<ReservationDocument>,
  ) {}

  async create(data: CreateReservationData): Promise<Reservation> {
    const reservation = new this.reservationModel(data);
    await reservation.save();
    this.logger.log(`Created reservation: ${data.reservationId}`);
    return reservation;
  }

  async findByReservationId(reservationId: string): Promise<Reservation | null> {
    return this.reservationModel.findOne({ reservationId }).exec();
  }

  async update(
    reservationId: string,
    data: UpdateReservationData,
  ): Promise<Reservation | null> {
    const reservation = await this.reservationModel
      .findOneAndUpdate({ reservationId }, data, { new: true })
      .exec();

    if (reservation) {
      this.logger.log(`Updated reservation: ${reservationId}`);
    }
    return reservation;
  }

  async findAll(): Promise<Reservation[]> {
    return this.reservationModel.find().exec();
  }

  async delete(reservationId: string): Promise<boolean> {
    const result = await this.reservationModel
      .deleteOne({ reservationId })
      .exec();
    return result.deletedCount > 0;
  }
}
