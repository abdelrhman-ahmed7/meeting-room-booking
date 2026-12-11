export interface Booking {
  id: number;
  roomId: number;
  title: string;
  bookedBy: string;
  startTime: string;
  endTime: string;
  createdAt: string;
}

export interface CreateBookingRequest {
  roomId: number;
  title: string;
  bookedBy: string;
  startTime: string;
  endTime: string;
}
