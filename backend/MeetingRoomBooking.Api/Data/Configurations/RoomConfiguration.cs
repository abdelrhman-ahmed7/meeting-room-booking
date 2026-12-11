using MeetingRoomBooking.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MeetingRoomBooking.Api.Data.Configurations;

public class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.HasKey(room => room.Id);

        builder.Property(room => room.Name)
            .IsRequired()
            .HasMaxLength(100);

        builder.HasMany(room => room.Bookings)
            .WithOne(booking => booking.Room)
            .HasForeignKey(booking => booking.RoomId)
            .IsRequired()
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasData(
            new Room { Id = 1, Name = "Meeting Room A", Capacity = 4, Floor = 1 },
            new Room { Id = 2, Name = "Meeting Room B", Capacity = 6, Floor = 1 },
            new Room { Id = 3, Name = "Meeting Room C", Capacity = 10, Floor = 2 },
            new Room { Id = 4, Name = "Meeting Room D", Capacity = 15, Floor = 2 },
            new Room { Id = 5, Name = "Conference Room", Capacity = 20, Floor = 3 });
    }
}
