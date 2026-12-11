using MeetingRoomBooking.Api.DTOs;

namespace MeetingRoomBooking.Api.Services;

public interface IBookingService
{
    Task<IReadOnlyList<BookingResponseDto>> GetDailyBookingsAsync(
        int roomId, string? date, CancellationToken cancellationToken);

    Task<BookingResponseDto> CreateBookingAsync(
        CreateBookingRequestDto? request, CancellationToken cancellationToken);

    Task DeleteBookingAsync(int id, CancellationToken cancellationToken);
}
