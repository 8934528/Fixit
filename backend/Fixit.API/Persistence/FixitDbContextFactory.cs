using Fixit.API.Configuration;
using Fixit.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Fixit.API.Persistence;

public class FixitDbContextFactory : IDesignTimeDbContextFactory<FixitDbContext>
{
    public FixitDbContext CreateDbContext(string[] args)
    {
        EnvLoader.LoadDotEnvIfPresent(Directory.GetCurrentDirectory());
        var (connectionString, _, _, _) = EnvLoader.ValidateAndReadConfig();

        var optionsBuilder = new DbContextOptionsBuilder<FixitDbContext>();
        optionsBuilder
            .UseNpgsql(connectionString, npgsql =>
                npgsql.MigrationsAssembly(typeof(FixitDbContext).Assembly.FullName))
            .ConfigureWarnings(warnings =>
                warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));

        return new FixitDbContext(optionsBuilder.Options);
    }
}

