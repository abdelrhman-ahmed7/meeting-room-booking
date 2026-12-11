namespace MeetingRoomBooking.Api.Entities;

public class Booking
{
    private DateTime _startTime;
    private DateTime _endTime;
    private DateTime _createdAt;

    public int Id { get; set; }
    public int RoomId { get; set; }
    public required string Title { get; set; }
    public required string BookedBy { get; set; }
    public required DateTime StartTime
    {
        get => _startTime;
        set => _startTime = RequireUtc(value);
    }

    public required DateTime EndTime
    {
        get => _endTime;
        set => _endTime = RequireUtc(value);
    }

    public required DateTime CreatedAt
    {
        get => _createdAt;
        set => _createdAt = RequireUtc(value);
    }

    public Room Room { get; set; } = null!;

    private static DateTime RequireUtc(DateTime value)
    {
        if (value.Kind != DateTimeKind.Utc)
        {
            throw new ArgumentException("Booking timestamps must be UTC.", nameof(value));
        }

        return value;
    }
}
