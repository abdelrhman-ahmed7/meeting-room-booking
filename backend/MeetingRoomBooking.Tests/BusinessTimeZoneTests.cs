using MeetingRoomBooking.Api.Services;

namespace MeetingRoomBooking.Tests;

public class BusinessTimeZoneTests
{
    [Fact]
    public void CairoDayRange_CoversDaylightSavingTransition()
    {
        var zone = new BusinessTimeZone();
        var firstDate = new DateOnly(2026, 1, 1);
        var transitionDate = Enumerable.Range(0, 365)
            .Select(offset => firstDate.AddDays(offset))
            .First(date =>
            {
                var (start, end) = zone.GetUtcDayRange(date);
                return end - start != TimeSpan.FromHours(24);
            });

        var (startUtc, endUtc) = zone.GetUtcDayRange(transitionDate);

        Assert.Equal(transitionDate, DateOnly.FromDateTime(zone.ToLocal(startUtc)));
        Assert.Equal(transitionDate, DateOnly.FromDateTime(zone.ToLocal(endUtc.AddTicks(-1))));
        Assert.Equal(transitionDate.AddDays(1), DateOnly.FromDateTime(zone.ToLocal(endUtc)));
        Assert.Contains(endUtc - startUtc, new[] { TimeSpan.FromHours(23), TimeSpan.FromHours(25) });
    }
}
