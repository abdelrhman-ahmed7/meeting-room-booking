namespace MeetingRoomBooking.Api.Exceptions;

public class BookingConflictException : Exception
{
    public BookingConflictException()
        : base("The room is already booked during the requested time.")
    {
    }
}
