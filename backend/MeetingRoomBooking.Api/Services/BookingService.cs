using System.Globalization;
using System.Text.RegularExpressions;
using MeetingRoomBooking.Api.Data;
using MeetingRoomBooking.Api.DTOs;
using MeetingRoomBooking.Api.Entities;
using MeetingRoomBooking.Api.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Api.Services;

public class BookingService(
    ApplicationDbContext dbContext,
    TimeProvider timeProvider,
    BusinessTimeZone businessTimeZone,
    SemaphoreSlim bookingWriteLock) : IBookingService
{
    private const string TimestampPattern =
        @"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?(?:Z|[+-]\d{2}:\d{2})$";

    public async Task<IReadOnlyList<BookingResponseDto>> GetDailyBookingsAsync(
        int roomId, string? date, CancellationToken cancellationToken)
    {
        if (roomId <= 0)
        {
            throw new ArgumentException("RoomId must be greater than zero.");
        }

        if (string.IsNullOrWhiteSpace(date) ||
            !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var businessDate) || businessDate == DateOnly.MaxValue)
        {
            throw new ArgumentException("Date must use yyyy-MM-dd format.");
        }

        if (!await dbContext.Rooms.AsNoTracking()
                .AnyAsync(room => room.Id == roomId, cancellationToken))
        {
            throw new KeyNotFoundException($"Room {roomId} was not found.");
        }

        var (startUtc, endUtc) = businessTimeZone.GetUtcDayRange(businessDate);
        return await dbContext.Bookings.AsNoTracking()
            .Where(booking => booking.RoomId == roomId &&
                booking.StartTime >= startUtc && booking.StartTime < endUtc)
            .OrderBy(booking => booking.StartTime)
            .ThenBy(booking => booking.Id)
            .Select(booking => new BookingResponseDto(
                booking.Id, booking.RoomId, booking.Title, booking.BookedBy,
                booking.StartTime, booking.EndTime, booking.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<BookingResponseDto> CreateBookingAsync(
        CreateBookingRequestDto? request, CancellationToken cancellationToken)
    {
        if (request is null)
        {
            throw new ArgumentException("A booking request body is required.");
        }

        if (request.RoomId <= 0)
        {
            throw new ArgumentException("RoomId must be greater than zero.");
        }

        var title = ValidateText(request.Title, "Title", 200);
        var bookedBy = ValidateText(request.BookedBy, "BookedBy", 254);
        var startUtc = ParseUtcTimestamp(request.StartTime, "StartTime");
        var endUtc = ParseUtcTimestamp(request.EndTime, "EndTime");

        if (endUtc <= startUtc)
        {
            throw new ArgumentException("EndTime must be greater than StartTime.");
        }

        if (startUtc < timeProvider.GetUtcNow().UtcDateTime)
        {
            throw new ArgumentException("StartTime must not be in the past.");
        }

        var localStart = businessTimeZone.ToLocal(startUtc);
        var localEnd = businessTimeZone.ToLocal(endUtc);
        if (localStart.Date != localEnd.Date)
        {
            throw new ArgumentException("StartTime and EndTime must be on the same Africa/Cairo calendar day.");
        }

        if (localStart.TimeOfDay < TimeSpan.FromHours(8) ||
            localEnd.TimeOfDay > TimeSpan.FromHours(20))
        {
            throw new ArgumentException("Bookings must be between 08:00 and 20:00 Africa/Cairo time.");
        }

        if (endUtc - startUtc > TimeSpan.FromHours(4))
        {
            throw new ArgumentException("A booking cannot exceed four hours.");
        }

        await bookingWriteLock.WaitAsync(cancellationToken);
        try
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

            if (!await dbContext.Rooms.AsNoTracking()
                    .AnyAsync(room => room.Id == request.RoomId, cancellationToken))
            {
                throw new KeyNotFoundException($"Room {request.RoomId} was not found.");
            }

            var overlaps = await dbContext.Bookings.AsNoTracking()
                .AnyAsync(booking => booking.RoomId == request.RoomId &&
                    booking.StartTime < endUtc && booking.EndTime > startUtc,
                    cancellationToken);
            if (overlaps)
            {
                throw new BookingConflictException();
            }

            var booking = new Booking
            {
                RoomId = request.RoomId,
                Title = title,
                BookedBy = bookedBy,
                StartTime = startUtc,
                EndTime = endUtc,
                CreatedAt = timeProvider.GetUtcNow().UtcDateTime
            };

            dbContext.Bookings.Add(booking);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ToResponse(booking);
        }
        finally
        {
            bookingWriteLock.Release();
        }
    }

    public async Task DeleteBookingAsync(int id, CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            throw new ArgumentException("Booking id must be greater than zero.");
        }

        await bookingWriteLock.WaitAsync(cancellationToken);
        try
        {
            var booking = await dbContext.Bookings.FindAsync([id], cancellationToken);
            if (booking is null)
            {
                throw new KeyNotFoundException($"Booking {id} was not found.");
            }

            dbContext.Bookings.Remove(booking);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        finally
        {
            bookingWriteLock.Release();
        }
    }

    private static string ValidateText(string? value, string field, int maximumLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException($"{field} is required.");
        }

        var trimmed = value.Trim();
        if (trimmed.Length > maximumLength)
        {
            throw new ArgumentException($"{field} cannot exceed {maximumLength} characters.");
        }

        return trimmed;
    }

    private static DateTime ParseUtcTimestamp(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 64 ||
            !Regex.IsMatch(value, TimestampPattern, RegexOptions.CultureInvariant,
                TimeSpan.FromMilliseconds(100)) ||
            !DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var timestamp))
        {
            throw new ArgumentException($"{field} must be an ISO 8601 timestamp with Z or an explicit UTC offset.");
        }

        return timestamp.UtcDateTime;
    }

    private static BookingResponseDto ToResponse(Booking booking) => new(
        booking.Id, booking.RoomId, booking.Title, booking.BookedBy,
        booking.StartTime, booking.EndTime, booking.CreatedAt);
}
