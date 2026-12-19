using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class Game : Form {
    const string Host = "tower-defence.example";
    readonly WebView2 browser = new WebView2();

    [STAThread]
    static void Main() {
        Application.EnableVisualStyles();
        Application.Run(new Game());
    }

    Game() {
        Text = "Tháp Phòng Thủ";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        MinimumSize = new Size(960, 640);
        BackColor = Color.FromArgb(8, 19, 31);
        WindowState = FormWindowState.Maximized;
        browser.Dock = DockStyle.Fill;
        browser.DefaultBackgroundColor = BackColor;
        Controls.Add(browser);
        Shown += async delegate {
            try { await StartGame(); }
            catch (Exception error) {
                if (IsDisposed) return;
                MessageBox.Show(this, "Không mở được game. Hãy kiểm tra Microsoft Edge WebView2 Runtime.\n" +
                    "Check Microsoft Edge WebView2 Runtime.\n" + error.Message, Text);
                Close();
            }
        };
    }

    async Task StartGame() {
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "TowerDefence", "WebView2");
        var env = await CoreWebView2Environment.CreateAsync(null, data);
        if (IsDisposed) return;
        await browser.EnsureCoreWebView2Async(env);
        var web = browser.CoreWebView2;
        web.Settings.AreDevToolsEnabled = false;
        web.Settings.AreDefaultContextMenusEnabled = false;
        web.Settings.IsZoomControlEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.AreBrowserAcceleratorKeysEnabled = false;
        web.NewWindowRequested += (sender, e) => e.Handled = true;
        web.NavigationStarting += (sender, e) => {
            Uri uri;
            e.Cancel = !Uri.TryCreate(e.Uri, UriKind.Absolute, out uri) ||
                uri.Scheme != "https" || uri.Host != Host || !uri.IsDefaultPort;
        };
        web.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game"),
            CoreWebView2HostResourceAccessKind.DenyCors);
        web.Navigate("https://" + Host + "/index.html");
    }
}
