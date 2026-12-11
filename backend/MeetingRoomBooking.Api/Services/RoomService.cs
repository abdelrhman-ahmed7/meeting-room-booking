using MeetingRoomBooking.Api.Data;
using MeetingRoomBooking.Api.DTOs;
using MeetingRoomBooking.Api.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Api.Services;

public class RoomService(
    ApplicationDbContext dbContext,
    TimeProvider timeProvider,
    BusinessTimeZone businessTimeZone) : IRoomService
{
    public async Task<IReadOnlyList<RoomResponseDto>> GetRoomsAsync(CancellationToken cancellationToken)
    {
        return await dbContext.Rooms.AsNoTracking()
            .OrderBy(room => room.Id)
            .Select(room => new RoomResponseDto(room.Id, room.Name, room.Capacity, room.Floor))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RoomResponseDto>> GetAvailableRoomsAsync(
        string? startTime, string? endTime, int? minCapacity,
        CancellationToken cancellationToken)
    {
        if (minCapacity is null or <= 0)
        {
            throw new RequestValidationException("MinCapacity must be a positive integer.");
        }

        var (startUtc, endUtc) = BookingTimeRules.ParseAndValidate(
            startTime, endTime, timeProvider, businessTimeZone);

        return await dbContext.Rooms.AsNoTracking()
            .Where(room => room.Capacity >= minCapacity &&
                !dbContext.Bookings.Any(booking => booking.RoomId == room.Id &&
                    booking.StartTime < endUtc && booking.EndTime > startUtc))
            .OrderBy(room => room.Id)
            .Select(room => new RoomResponseDto(room.Id, room.Name, room.Capacity, room.Floor))
            .ToListAsync(cancellationToken);
    }
}
