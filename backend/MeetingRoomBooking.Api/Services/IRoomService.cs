using MeetingRoomBooking.Api.DTOs;

namespace MeetingRoomBooking.Api.Services;

public interface IRoomService
{
    Task<IReadOnlyList<RoomResponseDto>> GetRoomsAsync(CancellationToken cancellationToken);
}
