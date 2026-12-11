namespace MeetingRoomBooking.Api.DTOs;

public class CreateBookingRequestDto
{
    public int RoomId { get; set; }
    public string? Title { get; set; }
    public string? BookedBy { get; set; }
    public string? StartTime { get; set; }
    public string? EndTime { get; set; }
}
