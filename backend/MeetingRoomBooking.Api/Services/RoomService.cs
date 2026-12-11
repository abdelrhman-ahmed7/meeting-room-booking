using MeetingRoomBooking.Api.Data;
using MeetingRoomBooking.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Api.Services;

public class RoomService(ApplicationDbContext dbContext) : IRoomService
{
    public async Task<IReadOnlyList<RoomResponseDto>> GetRoomsAsync(CancellationToken cancellationToken)
    {
        return await dbContext.Rooms.AsNoTracking()
            .OrderBy(room => room.Id)
            .Select(room => new RoomResponseDto(room.Id, room.Name, room.Capacity, room.Floor))
            .ToListAsync(cancellationToken);
    }
}
