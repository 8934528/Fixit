using Fixit.Mobile.Services;
using Microsoft.Extensions.Logging;

namespace Fixit.Mobile;

public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder
            .UseMauiApp<App>()
            .ConfigureFonts(fonts =>
            {
                fonts.AddFont("OpenSans-Regular.ttf", "OpenSansRegular");
            });

        builder.Services.AddMauiBlazorWebView();

        var defaultApiBase = DeviceInfo.Platform == DevicePlatform.Android
            ? "http://10.0.2.2:5080/api/"
            : "http://localhost:5080/api/";

        builder.Services.AddSingleton(_ => new HttpClient
        {
            BaseAddress = new Uri(defaultApiBase),
            Timeout = TimeSpan.FromSeconds(25)
        });

        builder.Services.AddSingleton<MobileToastService>();
        builder.Services.AddSingleton<OfflineDraftService>();
        builder.Services.AddSingleton<DeviceCapabilitiesService>();
        builder.Services.AddSingleton<MobileApiClient>();

#if DEBUG
        builder.Services.AddBlazorWebViewDeveloperTools();
        builder.Logging.AddDebug();
#endif

        return builder.Build();
    }
}
