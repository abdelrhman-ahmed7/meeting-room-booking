namespace MeetingRoomBooking.Api.DTOs;

public record BookingResponseDto(
    int Id,
    int RoomId,
    string Title,
    string BookedBy,
    DateTime StartTime,
    DateTime EndTime,
    DateTime CreatedAt);
