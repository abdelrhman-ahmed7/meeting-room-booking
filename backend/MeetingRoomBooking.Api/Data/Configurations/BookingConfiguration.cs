using MeetingRoomBooking.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MeetingRoomBooking.Api.Data.Configurations;

public class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.HasKey(booking => booking.Id);

        builder.Property(booking => booking.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(booking => booking.BookedBy)
            .IsRequired()
            .HasMaxLength(254);

        builder.Property(booking => booking.StartTime).HasConversion<long>();
        builder.Property(booking => booking.EndTime).HasConversion<long>();
        builder.Property(booking => booking.CreatedAt).HasConversion<long>();

        builder.HasIndex(booking => new { booking.RoomId, booking.StartTime, booking.EndTime })
            .IsUnique(false);
    }
}
