#!/usr/bin/env python3
"""
Offline Debian desktop runner for Result Engine.
Serves bundled static files over localhost on a fixed port so LocalStorage
and IndexedDB persist across launches, and opens a native GTK/WebKit2 window
with proper taskbar/panel icon, direct PDF export, and print dialog support
(with automatic fallback to installed browser app-mode if WebKit2 is absent).
"""

import base64
import functools
import http.server
import json
import os
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse

APP_DIR = os.path.dirname(os.path.abspath(__file__))
WWW_DIR = os.path.join(APP_DIR, "www")
ICON_PATH = os.path.join(APP_DIR, "icon.png")
FALLBACK_ICON_PATH = "/usr/share/icons/hicolor/256x256/apps/result-engine.png"
DEFAULT_PORT = 47832


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml",
        ".ttf": "font/ttf",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".json": "application/json; charset=utf-8",
    }

    def log_message(self, format, *args):
        pass

    def translate_path(self, path):
        parsed = urllib.parse.urlsplit(path).path
        rel = urllib.parse.unquote(parsed).lstrip("/")
        target = os.path.realpath(os.path.join(WWW_DIR, rel))
        root_real = os.path.realpath(WWW_DIR)
        if not (target == root_real or target.startswith(root_real + os.sep)):
            return os.path.join(root_real, "index.html")
        if os.path.isdir(target):
            idx = os.path.join(target, "index.html")
            if os.path.isfile(idx):
                return idx
        if not os.path.exists(target):
            return os.path.join(root_real, "index.html")
        return target


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def start_server() -> int:
    if port_in_use(DEFAULT_PORT):
        return DEFAULT_PORT

    handler = functools.partial(QuietHandler, directory=WWW_DIR)
    try:
        httpd = ReusableTCPServer(("127.0.0.1", DEFAULT_PORT), handler)
        port = DEFAULT_PORT
    except OSError:
        httpd = ReusableTCPServer(("127.0.0.1", 0), handler)
        port = httpd.server_address[1]

    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return port


def run_gtk_webkit(url: str) -> bool:
    try:
        import gi

        gi.require_version("Gtk", "3.0")
        loaded_wk = False
        for wk_ver in ("4.1", "4.0"):
            try:
                gi.require_version("WebKit2", wk_ver)
                loaded_wk = True
                break
            except ValueError:
                continue
        if not loaded_wk:
            return False

        from gi.repository import Gdk, GdkPixbuf, Gio, GLib, Gtk, WebKit2
    except Exception:
        return False

    # Set prgname and program class so X11 WM_CLASS and Wayland app_id match result-engine.desktop
    sys.argv = ["result-engine"] + sys.argv[1:]
    GLib.set_prgname("result-engine")
    GLib.set_application_name("Result Engine")
    Gtk.init(sys.argv)
    try:
        Gdk.set_program_class("result-engine")
    except Exception:
        pass

    icon_source = ICON_PATH if os.path.isfile(ICON_PATH) else FALLBACK_ICON_PATH
    pixbufs = []
    if os.path.isfile(icon_source):
        for size in (16, 24, 32, 48, 64, 128, 256):
            try:
                pb = GdkPixbuf.Pixbuf.new_from_file_at_size(icon_source, size, size)
                pixbufs.append(pb)
            except Exception:
                pass
        if pixbufs:
            Gtk.Window.set_default_icon_list(pixbufs)
    Gtk.Window.set_default_icon_name("result-engine")

    win = Gtk.Window(title="Result Engine — স্কুল রেজাল্ট ও প্রগতিপত্র")
    win.set_default_size(1280, 820)
    win.set_position(Gtk.WindowPosition.CENTER)
    try:
        win.set_wmclass("result-engine", "result-engine")
    except Exception:
        pass
    win.set_icon_name("result-engine")
    if pixbufs:
        win.set_icon_list(pixbufs)
    elif os.path.isfile(icon_source):
        try:
            win.set_icon_from_file(icon_source)
        except Exception:
            pass

    rgba = Gdk.RGBA()
    rgba.parse("#14171D")
    win.override_background_color(Gtk.StateFlags.NORMAL, rgba)

    data_dir = os.path.expanduser("~/.local/share/result-engine/webkit-data")
    cache_dir = os.path.expanduser("~/.cache/result-engine/webkit-cache")
    os.makedirs(data_dir, exist_ok=True)
    os.makedirs(cache_dir, exist_ok=True)

    wm = WebKit2.WebsiteDataManager(
        base_data_directory=data_dir,
        base_cache_directory=cache_dir,
    )
    context = WebKit2.WebContext.new_with_website_data_manager(wm)
    webview = WebKit2.WebView.new_with_context(context)

    settings = webview.get_settings()
    settings.set_enable_javascript(True)
    settings.set_enable_developer_extras(False)
    settings.set_javascript_can_access_clipboard(True)

    def make_page_setup(landscape: bool):
        ps = Gtk.PageSetup()
        paper = Gtk.PaperSize(Gtk.PAPER_NAME_A4)
        ps.set_paper_size_and_default_margins(paper)
        ps.set_orientation(
            Gtk.PageOrientation.LANDSCAPE if landscape else Gtk.PageOrientation.PORTRAIT
        )
        return ps

    def save_pdf_directly(suggested_name: str, landscape: bool) -> None:
        dialog = Gtk.FileChooserDialog(
            title="PDF ফাইল সংরক্ষণ করুন",
            parent=win,
            action=Gtk.FileChooserAction.SAVE,
        )
        dialog.add_buttons(
            Gtk.STOCK_CANCEL,
            Gtk.ResponseType.CANCEL,
            Gtk.STOCK_SAVE,
            Gtk.ResponseType.OK,
        )
        dialog.set_do_overwrite_confirmation(True)

        pdf_filter = Gtk.FileFilter()
        pdf_filter.set_name("PDF Documents (*.pdf)")
        pdf_filter.add_pattern("*.pdf")
        dialog.add_filter(pdf_filter)

        downloads_dir = os.path.expanduser("~/Downloads")
        if os.path.isdir(downloads_dir):
            dialog.set_current_folder(downloads_dir)

        safe_name = (suggested_name or "Result_Report.pdf").strip()
        if not safe_name.lower().endswith(".pdf"):
            safe_name += ".pdf"
        dialog.set_current_name(safe_name)

        resp = dialog.run()
        chosen = dialog.get_filename()
        dialog.destroy()

        if resp != Gtk.ResponseType.OK or not chosen:
            return

        if not chosen.lower().endswith(".pdf"):
            chosen += ".pdf"

        file_uri = Gio.File.new_for_path(chosen).get_uri()
        print_op = WebKit2.PrintOperation.new(webview)
        print_op.set_page_setup(make_page_setup(landscape))

        p_settings = Gtk.PrintSettings()
        p_settings.set_printer("Print to File")
        p_settings.set(Gtk.PRINT_SETTINGS_OUTPUT_FILE_FORMAT, "pdf")
        p_settings.set(Gtk.PRINT_SETTINGS_OUTPUT_URI, file_uri)
        print_op.set_print_settings(p_settings)

        def on_finished(_op):
            info = Gtk.MessageDialog(
                transient_for=win,
                flags=0,
                message_type=Gtk.MessageType.INFO,
                buttons=Gtk.ButtonsType.OK,
                text="PDF সেভ সম্পন্ন হয়েছে",
            )
            info.format_secondary_text(f"ফাইল সংরক্ষণ করা হয়েছে:\n{chosen}")
            info.run()
            info.destroy()

        def on_failed(_op, err):
            err_dlg = Gtk.MessageDialog(
                transient_for=win,
                flags=0,
                message_type=Gtk.MessageType.ERROR,
                buttons=Gtk.ButtonsType.OK,
                text="PDF সেভ করা যায়নি",
            )
            err_dlg.format_secondary_text(str(err))
            err_dlg.run()
            err_dlg.destroy()

        print_op.connect("finished", on_finished)
        print_op.connect("failed", on_failed)
        print_op.print_()

    def open_print_dialog(landscape: bool) -> None:
        print_op = WebKit2.PrintOperation.new(webview)
        print_op.set_page_setup(make_page_setup(landscape))
        print_op.run_dialog(win)

    def save_binary_file_directly(suggested_name: str, b64_data: str) -> None:
        dialog = Gtk.FileChooserDialog(
            title="ফাইল সংরক্ষণ করুন",
            parent=win,
            action=Gtk.FileChooserAction.SAVE,
        )
        dialog.add_buttons(
            Gtk.STOCK_CANCEL,
            Gtk.ResponseType.CANCEL,
            Gtk.STOCK_SAVE,
            Gtk.ResponseType.OK,
        )
        dialog.set_do_overwrite_confirmation(True)

        downloads_dir = os.path.expanduser("~/Downloads")
        if os.path.isdir(downloads_dir):
            dialog.set_current_folder(downloads_dir)

        safe_name = os.path.basename((suggested_name or "export.dat").strip()) or "export.dat"
        dialog.set_current_name(safe_name)

        resp = dialog.run()
        chosen = dialog.get_filename()
        dialog.destroy()

        if resp != Gtk.ResponseType.OK or not chosen:
            return

        try:
            raw_bytes = base64.b64decode(b64_data)
            with open(chosen, "wb") as f:
                f.write(raw_bytes)
            info = Gtk.MessageDialog(
                transient_for=win,
                flags=0,
                message_type=Gtk.MessageType.INFO,
                buttons=Gtk.ButtonsType.OK,
                text="ফাইল সংরক্ষণ সম্পন্ন হয়েছে",
            )
            info.format_secondary_text(f"ফাইল সেভ করা হয়েছে:\n{chosen}")
            info.run()
            info.destroy()
        except Exception as err:
            err_dlg = Gtk.MessageDialog(
                transient_for=win,
                flags=0,
                message_type=Gtk.MessageType.ERROR,
                buttons=Gtk.ButtonsType.OK,
                text="ফাইল সংরক্ষণ করা যায়নি",
            )
            err_dlg.format_secondary_text(str(err))
            err_dlg.run()
            err_dlg.destroy()

    # Inject DesktopPdfBridge so web buttons can directly save PDF/files or open Print dialog
    ucm = webview.get_user_content_manager()
    bridge_js = """
    (function() {
      window.DesktopPdfBridge = {
        savePdf: function(filename, landscape) {
          try {
            window.webkit.messageHandlers.desktopBridge.postMessage(
              JSON.stringify({
                action: 'savePdf',
                filename: String(filename || 'Result_Report.pdf'),
                landscape: !!landscape
              })
            );
          } catch (e) {
            window.print();
          }
        },
        printDialog: function(landscape) {
          try {
            window.webkit.messageHandlers.desktopBridge.postMessage(
              JSON.stringify({
                action: 'printDialog',
                landscape: !!landscape
              })
            );
          } catch (e) {
            window.print();
          }
        },
        saveFile: function(base64Data, filename, mimeType) {
          window.webkit.messageHandlers.desktopBridge.postMessage(
            JSON.stringify({
              action: 'saveFile',
              filename: String(filename || 'export.dat'),
              mimeType: String(mimeType || 'application/octet-stream'),
              base64: String(base64Data || '')
            })
          );
        }
      };
    })();
    """
    bridge_script = WebKit2.UserScript(
        bridge_js,
        WebKit2.UserContentInjectedFrames.TOP_FRAME,
        WebKit2.UserScriptInjectionTime.START,
        None,
        None,
    )
    ucm.add_script(bridge_script)
    ucm.register_script_message_handler("desktopBridge")

    def on_desktop_bridge_msg(_ucm, js_result):
        try:
            if hasattr(js_result, "get_js_value"):
                raw = js_result.get_js_value().to_string()
            elif hasattr(js_result, "to_string"):
                raw = js_result.to_string()
            else:
                raw = str(js_result)
            payload = json.loads(raw)
        except Exception:
            return

        action = payload.get("action")
        landscape = bool(payload.get("landscape", False))
        filename = payload.get("filename") or "Result_Report.pdf"

        if action == "savePdf":
            GLib.idle_add(lambda: save_pdf_directly(filename, landscape) or False)
        elif action == "printDialog":
            GLib.idle_add(lambda: open_print_dialog(landscape) or False)
        elif action == "saveFile":
            b64 = payload.get("base64") or ""
            GLib.idle_add(lambda: save_binary_file_directly(filename, b64) or False)

    ucm.connect("script-message-received::desktopBridge", on_desktop_bridge_msg)

    def on_print(_wv, print_op):
        print_op.run_dialog(win)
        return True

    def on_download_started(_ctx, download):
        def on_decide_dest(dl, suggested_filename):
            dialog = Gtk.FileChooserDialog(
                title="ফাইল সংরক্ষণ করুন",
                parent=win,
                action=Gtk.FileChooserAction.SAVE,
            )
            dialog.add_buttons(
                Gtk.STOCK_CANCEL,
                Gtk.ResponseType.CANCEL,
                Gtk.STOCK_SAVE,
                Gtk.ResponseType.OK,
            )
            dialog.set_do_overwrite_confirmation(True)
            downloads_dir = os.path.expanduser("~/Downloads")
            if os.path.isdir(downloads_dir):
                dialog.set_current_folder(downloads_dir)
            dialog.set_current_name(suggested_filename or "export")
            resp = dialog.run()
            chosen = dialog.get_filename()
            dialog.destroy()
            if resp == Gtk.ResponseType.OK and chosen:
                uri = Gio.File.new_for_path(chosen).get_uri()
                dl.set_destination(uri)
                return True
            dl.cancel()
            return True

        download.connect("decide-destination", on_decide_dest)

    webview.connect("print", on_print)
    context.connect("download-started", on_download_started)

    webview.load_uri(url)
    win.add(webview)
    win.connect("destroy", Gtk.main_quit)
    win.show_all()
    Gtk.main()
    return True


def run_browser_fallback(url: str) -> None:
    profile_dir = os.path.expanduser("~/.local/share/result-engine/browser-profile")
    os.makedirs(profile_dir, exist_ok=True)

    chromium_bins = [
        "google-chrome",
        "chromium",
        "chromium-browser",
        "brave-browser",
        "microsoft-edge",
    ]
    for bin_name in chromium_bins:
        exe = shutil.which(bin_name)
        if exe:
            proc = subprocess.Popen(
                [
                    exe,
                    f"--app={url}",
                    f"--user-data-dir={profile_dir}",
                    "--class=result-engine",
                    "--name=result-engine",
                ]
            )
            proc.wait()
            return

    if shutil.which("xdg-open"):
        subprocess.Popen(["xdg-open", url])
        # Keep local static server alive while user interacts in browser
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass


def main() -> None:
    port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    if not run_gtk_webkit(url):
        run_browser_fallback(url)


if __name__ == "__main__":
    main()
