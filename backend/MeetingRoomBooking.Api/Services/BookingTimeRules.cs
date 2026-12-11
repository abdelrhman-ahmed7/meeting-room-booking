using System.Globalization;
using System.Text.RegularExpressions;
using MeetingRoomBooking.Api.Exceptions;

namespace MeetingRoomBooking.Api.Services;

internal static class BookingTimeRules
{
    private const string TimestampPattern =
        @"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?(?:Z|[+-]\d{2}:\d{2})$";

    public static (DateTime StartUtc, DateTime EndUtc) ParseAndValidate(
        string? startTime, string? endTime, TimeProvider timeProvider,
        BusinessTimeZone businessTimeZone)
    {
        var startUtc = ParseUtcTimestamp(startTime, "StartTime");
        var endUtc = ParseUtcTimestamp(endTime, "EndTime");

        if (endUtc <= startUtc)
        {
            throw new RequestValidationException("EndTime must be greater than StartTime.");
        }

        if (startUtc < timeProvider.GetUtcNow().UtcDateTime)
        {
            throw new RequestValidationException("StartTime must not be in the past.");
        }

        var localStart = businessTimeZone.ToLocal(startUtc);
        var localEnd = businessTimeZone.ToLocal(endUtc);
        if (localStart.Date != localEnd.Date)
        {
            throw new RequestValidationException("StartTime and EndTime must be on the same Africa/Cairo calendar day.");
        }

        if (localStart.TimeOfDay < TimeSpan.FromHours(8) ||
            localEnd.TimeOfDay > TimeSpan.FromHours(20))
        {
            throw new RequestValidationException("Bookings must be between 08:00 and 20:00 Africa/Cairo time.");
        }

        if (endUtc - startUtc > TimeSpan.FromHours(4))
        {
            throw new RequestValidationException("A booking cannot exceed four hours.");
        }

        return (startUtc, endUtc);
    }

    private static DateTime ParseUtcTimestamp(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 64 ||
            !Regex.IsMatch(value, TimestampPattern, RegexOptions.CultureInvariant,
                TimeSpan.FromMilliseconds(100)) ||
            !DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var timestamp))
        {
            throw new RequestValidationException($"{field} must be an ISO 8601 timestamp with Z or an explicit UTC offset.");
        }

        return timestamp.UtcDateTime;
    }
}
