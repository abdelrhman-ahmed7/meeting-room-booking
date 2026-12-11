using MeetingRoomBooking.Api.DTOs;

namespace MeetingRoomBooking.Api.Services;

public interface IRoomService
{
    Task<IReadOnlyList<RoomResponseDto>> GetRoomsAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<RoomResponseDto>> GetAvailableRoomsAsync(
        string? startTime, string? endTime, int? minCapacity,
        CancellationToken cancellationToken);
}
