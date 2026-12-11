namespace MeetingRoomBooking.Api.Services;

public class BusinessTimeZone
{
    private readonly TimeZoneInfo _zone = ResolveCairoTimeZone();

    public DateTime ToLocal(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(utc, _zone);

    public (DateTime StartUtc, DateTime EndUtc) GetUtcDayRange(DateOnly date)
    {
        return (GetUtcDayStart(date), GetUtcDayStart(date.AddDays(1)));
    }

    private DateTime GetUtcDayStart(DateOnly date)
    {
        var local = date.ToDateTime(TimeOnly.MinValue);

        // Some Cairo daylight-saving transitions skip local midnight.
        while (_zone.IsInvalidTime(local))
        {
            local = local.AddMinutes(1);
        }

        var offset = _zone.IsAmbiguousTime(local)
            ? _zone.GetAmbiguousTimeOffsets(local).Max()
            : _zone.GetUtcOffset(local);

        return new DateTimeOffset(local, offset).UtcDateTime;
    }

    private static TimeZoneInfo ResolveCairoTimeZone()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo");
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time");
        }
    }
}
