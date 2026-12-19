using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Fixit.API.Configuration;
using Fixit.API.Middleware;
using Fixit.Applications.Interfaces;
using Fixit.Infrastructure.Imaging;
using Fixit.Infrastructure.Persistence;
using Fixit.Infrastructure.Security;
using Fixit.Infrastructure.Services;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Load environment variables (.env) and validate required secrets
EnvLoader.LoadDotEnvIfPresent(builder.Environment.ContentRootPath);
var (connectionString, jwtKey, jwtIssuer, jwtAudience) = EnvLoader.ValidateAndReadConfig();

// Database & Infrastructure Services
builder.Services.AddDbContext<FixitDbContext>(options =>
    options.UseNpgsql(connectionString, npgsql =>
        npgsql.MigrationsAssembly(typeof(FixitDbContext).Assembly.FullName))
           .ConfigureWarnings(warnings =>
               warnings.Ignore(
                   Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning,
                   Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.ConnectionError)));

var jwtSettings = new JwtSettings
{
    Key = jwtKey,
    Issuer = jwtIssuer,
    Audience = jwtAudience,
    AccessTokenExpirationMinutes = 30
};

builder.Services.AddSingleton(jwtSettings);
builder.Services.AddSingleton<SecurityService>();
builder.Services.AddSingleton<IPasswordHasher>(sp => sp.GetRequiredService<SecurityService>());
builder.Services.AddSingleton<IJwtTokenGenerator>(sp => sp.GetRequiredService<SecurityService>());
builder.Services.AddSingleton<IImageProcessingService, ImageProcessingService>();
builder.Services.AddSingleton<IOfficialPdfGenerator, OfficialPdfGenerator>();

builder.Services.AddScoped<IAccessControlService, AccessControlService>();
builder.Services.AddScoped<IMunicipalityService, MunicipalityService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<ICategoryService, CategoryService>();
builder.Services.AddScoped<ITeamService, TeamService>();
builder.Services.AddScoped<IReportService, ReportService>();
builder.Services.AddScoped<IOfficialDocumentService, OfficialDocumentService>();
builder.Services.AddMemoryCache();
builder.Services.AddHttpClient<IGeocodingService, NominatimGeocodingService>(client =>
{
    var baseUrl = Environment.GetEnvironmentVariable("GEOCODING_BASE_URL") ?? "https://nominatim.openstreetmap.org/";
    if (!baseUrl.EndsWith('/')) baseUrl += "/";
    client.BaseAddress = new Uri(baseUrl);
    client.Timeout = TimeSpan.FromSeconds(8);
    var userAgent = Environment.GetEnvironmentVariable("GEOCODING_USER_AGENT")
                    ?? "FixitCommunityReporting/1.0 (https://fixit.local)";
    client.DefaultRequestHeaders.UserAgent.ParseAdd(userAgent);
    client.DefaultRequestHeaders.Accept.ParseAdd("application/json");
});

// Authentication & Role-Based Authorization
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
        options.SaveToken = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtIssuer,
            ValidateAudience = true,
            ValidAudience = jwtAudience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("AdminOnly", policy =>
        policy.RequireRole(RoleNames.Administrator))
    .AddPolicy("MunicipalStaffOnly", policy =>
        policy.RequireRole(RoleNames.MunicipalStaff))
    .AddPolicy("StaffOrAdmin", policy =>
        policy.RequireRole(RoleNames.Administrator, RoleNames.MunicipalStaff))
    .AddPolicy("WorkerOrStaff", policy =>
        policy.RequireRole(RoleNames.MunicipalStaff, RoleNames.MaintenanceWorker))
    .AddPolicy("WorkerOrStaffOrAdmin", policy =>
        policy.RequireRole(RoleNames.Administrator, RoleNames.MunicipalStaff, RoleNames.MaintenanceWorker));

// Rate Limiting
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddFixedWindowLimiter("auth", limiterOptions =>
    {
        limiterOptions.PermitLimit = 15;
        limiterOptions.Window = TimeSpan.FromMinutes(1);
        limiterOptions.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        limiterOptions.QueueLimit = 0;
    });

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "global",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1)
            }));
});

// CORS Configuration
var allowedOriginsRaw = Environment.GetEnvironmentVariable("ALLOWED_ORIGINS") ?? "http://localhost:8526,https://localhost:8526,http://localhost:5173,https://localhost:5173";

var allowedOrigins = allowedOriginsRaw
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .ToHashSet(StringComparer.OrdinalIgnoreCase);

builder.Services.AddCors(options =>
{
    options.AddPolicy("FixitCors", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
              {
                  if (allowedOrigins.Contains(origin))
                  {
                      return true;
                  }

                  if (Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                  {
                      return uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) || uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase);
                  }

                  return false;
              })
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()
              .WithExposedHeaders("Content-Disposition", "X-Document-Number");
    });
});

// Controllers, Validation & OpenAPI
builder.Services
    .AddControllers()
    .AddJsonOptions(opts =>
    {
        opts.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context.ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .ToList();

            var response = ApiResponse<object>.Fail("Validation failed for one or more fields.", errors);
            return new BadRequestObjectResult(response);
        };
    });

builder.Services.AddOpenApi();

var app = builder.Build();

app.UseCors("FixitCors");
app.UseMiddleware<GlobalExceptionMiddleware>();

// Apply pending EF Core migrations and seed initial reference data when database is reachable
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        await DatabaseSeeder.SeedAsync(db, hasher, logger);
    }
    catch (Exception ex)
    {
        logger.LogWarning("Database setup skipped because PostgreSQL is not reachable ({Message}). Start PostgreSQL and restart the API to run migrations and seed data.", ex.Message);
    }
}

app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "Fixit Community Reporting API v1");
    options.DocumentTitle = "Fixit API Documentation";
});

if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", () => Results.Ok(ApiResponse<object>.Ok(new
{
    Service = "Fixit.API",
    Status = "Healthy",
    Environment = app.Environment.EnvironmentName
}))).AllowAnonymous();

app.MapControllers();

app.Run();

public partial class Program;
