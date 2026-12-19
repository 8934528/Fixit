using Fixit.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Persistence;

public class FixitDbContext(DbContextOptions<FixitDbContext> options) : DbContext(options)
{
    public DbSet<Municipality> Municipalities => Set<Municipality>();
    public DbSet<Ward> Wards => Set<Ward>();
    public DbSet<MunicipalitySuggestion> MunicipalitySuggestions => Set<MunicipalitySuggestion>();
    public DbSet<ReferenceDataImport> ReferenceDataImports => Set<ReferenceDataImport>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<ReportCategory> ReportCategories => Set<ReportCategory>();
    public DbSet<CommunityReport> CommunityReports => Set<CommunityReport>();
    public DbSet<ReportPhoto> ReportPhotos => Set<ReportPhoto>();
    public DbSet<ReportPhotoContent> ReportPhotoContents => Set<ReportPhotoContent>();
    public DbSet<MaintenanceTeam> MaintenanceTeams => Set<MaintenanceTeam>();
    public DbSet<MaintenanceTeamMember> MaintenanceTeamMembers => Set<MaintenanceTeamMember>();
    public DbSet<ReportAssignment> ReportAssignments => Set<ReportAssignment>();
    public DbSet<ReportStatusHistory> ReportStatusHistories => Set<ReportStatusHistory>();
    public DbSet<ReportComment> ReportComments => Set<ReportComment>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<NotificationPreference> NotificationPreferences => Set<NotificationPreference>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<OfficialDocumentRecord> OfficialDocumentRecords => Set<OfficialDocumentRecord>();
    public DbSet<OfficialDocumentSequence> OfficialDocumentSequences => Set<OfficialDocumentSequence>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Municipality>(entity =>
        {
            entity.ToTable(t => t.HasCheckConstraint(
                "CK_Municipalities_Type_DistrictOrLocal",
                "\"Type\" IN (2, 3)"));
            entity.HasKey(m => m.Id);
            entity.Property(m => m.OfficialCode).IsRequired().HasMaxLength(20);
            entity.HasIndex(m => m.OfficialCode).IsUnique();
            entity.Property(m => m.Name).IsRequired().HasMaxLength(150);
            entity.HasIndex(m => new { m.Province, m.Type, m.IsActive });
            entity.HasIndex(m => m.DistrictMunicipalityId);
            entity.Property(m => m.DataSource).HasMaxLength(150);
            entity.Property(m => m.DataVersion).HasMaxLength(50);

            entity.HasOne(m => m.DistrictMunicipality)
                .WithMany(d => d.LocalMunicipalities)
                .HasForeignKey(m => m.DistrictMunicipalityId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Ward>(entity =>
        {
            entity.HasKey(w => w.Id);
            entity.HasIndex(w => new { w.MunicipalityId, w.WardNumber }).IsUnique();
            entity.Property(w => w.OfficialCode).HasMaxLength(30);
            entity.Property(w => w.Name).IsRequired().HasMaxLength(120);

            entity.HasOne(w => w.Municipality)
                .WithMany(m => m.Wards)
                .HasForeignKey(w => w.MunicipalityId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<MunicipalitySuggestion>(entity =>
        {
            entity.ToTable(t => t.HasCheckConstraint(
                "CK_MunicipalitySuggestions_Type_DistrictOrLocal",
                "\"MunicipalityType\" IS NULL OR \"MunicipalityType\" IN (2, 3)"));
            entity.HasKey(s => s.Id);
            entity.Property(s => s.SuggestedName).IsRequired().HasMaxLength(150);
            entity.Property(s => s.NormalizedName).IsRequired().HasMaxLength(150);
            entity.Property(s => s.ReviewNotes).HasMaxLength(1000);
            entity.HasIndex(s => new { s.Province, s.NormalizedName, s.Status });
            entity.HasIndex(s => s.Status);

            entity.HasOne(s => s.SubmittedByUser)
                .WithMany(u => u.MunicipalitySuggestions)
                .HasForeignKey(s => s.SubmittedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(s => s.ReviewedByAdmin)
                .WithMany()
                .HasForeignKey(s => s.ReviewedByAdminId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(s => s.ApprovedMunicipality)
                .WithMany()
                .HasForeignKey(s => s.ApprovedMunicipalityId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ReferenceDataImport>(entity =>
        {
            entity.HasKey(i => i.Id);
            entity.Property(i => i.DatasetName).IsRequired().HasMaxLength(100);
            entity.Property(i => i.Source).IsRequired().HasMaxLength(200);
            entity.Property(i => i.Version).IsRequired().HasMaxLength(50);
            entity.HasIndex(i => new { i.DatasetName, i.Version }).IsUnique();
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(u => u.Id);
            entity.Property(u => u.FullName).IsRequired().HasMaxLength(120);
            entity.Property(u => u.Email).IsRequired().HasMaxLength(180);
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.PhoneNumber).HasMaxLength(30);
            entity.Property(u => u.ResidentialArea).HasMaxLength(120);
            entity.Property(u => u.TownOrSuburb).HasMaxLength(120);
            entity.Property(u => u.Department).HasMaxLength(120);
            entity.Property(u => u.PasswordHash).IsRequired();
            entity.HasIndex(u => u.MunicipalityId);
            entity.HasIndex(u => u.MunicipalityVerificationStatus);
            entity.HasIndex(u => u.RequiresMunicipalityReview);

            entity.HasOne(u => u.Municipality)
                .WithMany(m => m.Users)
                .HasForeignKey(u => u.MunicipalityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(u => u.Ward)
                .WithMany(w => w.Residents)
                .HasForeignKey(u => u.WardId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(u => u.CreatedByUser)
                .WithMany()
                .HasForeignKey(u => u.CreatedByUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(r => r.Id);
            entity.Property(r => r.Name).IsRequired().HasMaxLength(60);
            entity.HasIndex(r => r.Name).IsUnique();
            entity.Property(r => r.Description).HasMaxLength(250);
        });

        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.HasKey(ur => new { ur.UserId, ur.RoleId });
            entity.HasOne(ur => ur.User)
                .WithMany(u => u.UserRoles)
                .HasForeignKey(ur => ur.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ur => ur.Role)
                .WithMany(r => r.UserRoles)
                .HasForeignKey(ur => ur.RoleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ReportCategory>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.Name).IsRequired().HasMaxLength(100);
            entity.Property(c => c.Code).IsRequired().HasMaxLength(20);
            entity.HasIndex(c => c.Code).IsUnique();
            entity.HasIndex(c => c.Name).IsUnique();
            entity.Property(c => c.Description).HasMaxLength(500);
        });

        modelBuilder.Entity<CommunityReport>(entity =>
        {
            entity.HasKey(r => r.Id);
            entity.Property(r => r.ReferenceNumber).IsRequired().HasMaxLength(40);
            entity.HasIndex(r => r.ReferenceNumber).IsUnique();
            entity.HasIndex(r => r.Status);
            entity.HasIndex(r => r.Priority);
            entity.HasIndex(r => r.SubmittedAtUtc);
            entity.HasIndex(r => new { r.MunicipalityId, r.Status });
            entity.HasIndex(r => r.RequiresCentralReview);
            entity.HasIndex(r => new { r.Latitude, r.Longitude });
            entity.HasIndex(r => new { r.ResidentId, r.ClientSubmissionKey });

            entity.Property(r => r.Title).IsRequired().HasMaxLength(160);
            entity.Property(r => r.Description).IsRequired().HasMaxLength(3000);
            entity.Property(r => r.Latitude).HasPrecision(10, 7);
            entity.Property(r => r.Longitude).HasPrecision(10, 7);
            entity.Property(r => r.AddressDescription).IsRequired().HasMaxLength(300);
            entity.Property(r => r.AreaOrWard).HasMaxLength(120);
            entity.Property(r => r.TownOrSuburb).HasMaxLength(120);
            entity.Property(r => r.RejectionReason).HasMaxLength(1000);
            entity.Property(r => r.ResolutionNotes).HasMaxLength(1500);
            entity.Property(r => r.ObstacleNotes).HasMaxLength(1500);
            entity.Property(r => r.ClientSubmissionKey).HasMaxLength(100);
            entity.Property(r => r.RowVersion).IsRowVersion();

            entity.HasOne(r => r.Category)
                .WithMany(c => c.Reports)
                .HasForeignKey(r => r.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Resident)
                .WithMany(u => u.SubmittedReports)
                .HasForeignKey(r => r.ResidentId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Municipality)
                .WithMany(m => m.Reports)
                .HasForeignKey(r => r.MunicipalityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Ward)
                .WithMany(w => w.Reports)
                .HasForeignKey(r => r.WardId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(r => r.AssignedTeam)
                .WithMany(t => t.AssignedReports)
                .HasForeignKey(r => r.AssignedTeamId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(r => r.AssignedWorker)
                .WithMany()
                .HasForeignKey(r => r.AssignedWorkerId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(r => r.DuplicateOfReport)
                .WithMany()
                .HasForeignKey(r => r.DuplicateOfReportId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ReportPhoto>(entity =>
        {
            entity.HasKey(p => p.Id);
            entity.Property(p => p.OriginalFileName).IsRequired().HasMaxLength(255);
            entity.Property(p => p.ContentType).IsRequired().HasMaxLength(80);
            entity.Property(p => p.Caption).HasMaxLength(300);

            entity.HasIndex(p => new { p.ReportId, p.UploadedAtUtc });

            entity.HasOne(p => p.Report)
                .WithMany(r => r.Photos)
                .HasForeignKey(p => p.ReportId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(p => p.UploadedByUser)
                .WithMany()
                .HasForeignKey(p => p.UploadedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReportPhotoContent>(entity =>
        {
            entity.HasKey(c => c.PhotoId);
            entity.Property(c => c.ImageData).IsRequired().HasColumnType("bytea");
            entity.Property(c => c.ThumbnailData).HasColumnType("bytea");
            entity.Property(c => c.ThumbnailContentType).HasMaxLength(80);

            entity.HasOne(c => c.Photo)
                .WithOne(p => p.Content)
                .HasForeignKey<ReportPhotoContent>(c => c.PhotoId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<MaintenanceTeam>(entity =>
        {
            entity.HasKey(t => t.Id);
            entity.Property(t => t.Name).IsRequired().HasMaxLength(120);
            entity.Property(t => t.Code).IsRequired().HasMaxLength(25);
            entity.HasIndex(t => new { t.MunicipalityId, t.Code }).IsUnique();
            entity.HasIndex(t => t.MunicipalityId);
            entity.Property(t => t.Department).IsRequired().HasMaxLength(120);
            entity.Property(t => t.Description).HasMaxLength(500);
            entity.Property(t => t.CoverageArea).HasMaxLength(150);

            entity.HasOne(t => t.Municipality)
                .WithMany(m => m.MaintenanceTeams)
                .HasForeignKey(t => t.MunicipalityId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(t => t.CreatedByUser)
                .WithMany()
                .HasForeignKey(t => t.CreatedByUserId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(t => t.Supervisor)
                .WithMany()
                .HasForeignKey(t => t.SupervisorId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<MaintenanceTeamMember>(entity =>
        {
            entity.HasKey(m => m.Id);
            entity.HasIndex(m => new { m.TeamId, m.WorkerId }).IsUnique();
            entity.Property(m => m.RoleInTeam).IsRequired().HasMaxLength(80);

            entity.HasOne(m => m.Team)
                .WithMany(t => t.Members)
                .HasForeignKey(m => m.TeamId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(m => m.Worker)
                .WithMany(u => u.TeamMemberships)
                .HasForeignKey(m => m.WorkerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ReportAssignment>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.HasIndex(a => new { a.ReportId, a.IsActive });
            entity.Property(a => a.Instructions).HasMaxLength(1000);

            entity.HasOne(a => a.Report)
                .WithMany(r => r.Assignments)
                .HasForeignKey(a => a.ReportId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(a => a.Team)
                .WithMany(t => t.ReportAssignments)
                .HasForeignKey(a => a.TeamId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(a => a.Worker)
                .WithMany()
                .HasForeignKey(a => a.WorkerId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(a => a.AssignedByUser)
                .WithMany()
                .HasForeignKey(a => a.AssignedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReportStatusHistory>(entity =>
        {
            entity.HasKey(h => h.Id);
            entity.HasIndex(h => new { h.ReportId, h.ChangedAtUtc });
            entity.Property(h => h.Notes).IsRequired().HasMaxLength(1500);

            entity.HasOne(h => h.Report)
                .WithMany(r => r.StatusHistory)
                .HasForeignKey(h => h.ReportId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(h => h.ChangedByUser)
                .WithMany()
                .HasForeignKey(h => h.ChangedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ReportComment>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.HasIndex(c => new { c.ReportId, c.CreatedAtUtc });
            entity.Property(c => c.Content).IsRequired().HasMaxLength(1500);

            entity.HasOne(c => c.Report)
                .WithMany(r => r.Comments)
                .HasForeignKey(c => c.ReportId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(c => c.Author)
                .WithMany()
                .HasForeignKey(c => c.AuthorId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasKey(n => n.Id);
            entity.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAtUtc });
            entity.Property(n => n.Title).IsRequired().HasMaxLength(160);
            entity.Property(n => n.Message).IsRequired().HasMaxLength(1000);
            entity.Property(n => n.FailureReason).HasMaxLength(500);

            entity.HasOne(n => n.User)
                .WithMany(u => u.Notifications)
                .HasForeignKey(n => n.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(n => n.Report)
                .WithMany()
                .HasForeignKey(n => n.ReportId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<NotificationPreference>(entity =>
        {
            entity.HasKey(np => np.Id);
            entity.HasIndex(np => np.UserId).IsUnique();

            entity.HasOne(np => np.User)
                .WithOne(u => u.NotificationPreference)
                .HasForeignKey<NotificationPreference>(np => np.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.HasIndex(a => a.TimestampUtc);
            entity.HasIndex(a => new { a.EntityName, a.Action });
            entity.Property(a => a.Action).IsRequired().HasMaxLength(80);
            entity.Property(a => a.EntityName).IsRequired().HasMaxLength(80);
            entity.Property(a => a.EntityId).HasMaxLength(80);
            entity.Property(a => a.UserEmail).HasMaxLength(180);
            entity.Property(a => a.UserRole).HasMaxLength(60);
            entity.Property(a => a.IpAddress).HasMaxLength(64);
            entity.Property(a => a.ChangeSummary).IsRequired().HasMaxLength(2000);
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(rt => rt.Id);
            entity.HasIndex(rt => rt.TokenHash).IsUnique();
            entity.Property(rt => rt.TokenHash).IsRequired().HasMaxLength(128);
            entity.Property(rt => rt.ReplacedByTokenHash).HasMaxLength(128);
            entity.Property(rt => rt.CreatedByIp).HasMaxLength(64);

            entity.HasOne(rt => rt.User)
                .WithMany(u => u.RefreshTokens)
                .HasForeignKey(rt => rt.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OfficialDocumentRecord>(entity =>
        {
            entity.HasKey(d => d.Id);
            entity.Property(d => d.DocumentNumber).IsRequired().HasMaxLength(40);
            entity.HasIndex(d => d.DocumentNumber).IsUnique();
            entity.Property(d => d.DocumentTitle).IsRequired().HasMaxLength(160);
            entity.Property(d => d.GeneratedByFullName).IsRequired().HasMaxLength(120);
            entity.Property(d => d.GeneratedByRole).IsRequired().HasMaxLength(40);
            entity.Property(d => d.MunicipalityName).HasMaxLength(150);
            entity.Property(d => d.FailureReason).HasMaxLength(500);
            entity.HasIndex(d => d.GeneratedAtUtc);
            entity.HasIndex(d => new { d.MunicipalityId, d.GeneratedAtUtc });
            entity.HasIndex(d => d.Category);

            entity.HasOne(d => d.GeneratedByUser)
                .WithMany()
                .HasForeignKey(d => d.GeneratedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(d => d.Municipality)
                .WithMany()
                .HasForeignKey(d => d.MunicipalityId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<OfficialDocumentSequence>(entity =>
        {
            entity.HasKey(s => s.ScopeKey);
            entity.Property(s => s.ScopeKey).IsRequired().HasMaxLength(20);
        });
    }
}

