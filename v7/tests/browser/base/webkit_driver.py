"""Driver WebKitGTK nativo para o ensaio Linux em arquivo local, sem WebDriver."""
import atexit
import ctypes as C
import ctypes.util
import json
import os
from pathlib import Path
import secrets
import struct
import subprocess as sp
import time

P, I, S, U, L = C.c_void_p, C.c_int, C.c_char_p, C.c_uint, C.c_long
CB = C.CFUNCTYPE(None, P, P, P)


def lib(name):
    return C.CDLL(ctypes.util.find_library(name))


def fun(library, name, result, *args):
    f = getattr(library, name)
    f.argtypes, f.restype = args, result
    return f


class Browser:
    def __init__(self, profile, width=1120, height=760, *, composite=False):
        profile = Path(profile).resolve()
        profile.mkdir(parents=True, exist_ok=True, mode=0o700)
        source = Path(__file__).with_name('loopback.c')
        shim = profile / 'loopback.so'
        sp.run(['cc', '-Wall', '-shared', '-fPIC', str(source), '-ldl', '-o', str(shim)], check=True)
        num = str(100 + secrets.randbelow(400))
        auth = profile / 'xdisplay-auth'
        def field(data):
            return struct.pack('!H', len(data)) + data
        auth.write_bytes(struct.pack('!H', 65535) + field(b'') + field(num.encode()) +
                         field(b'MIT-MAGIC-COOKIE-1') + field(secrets.token_bytes(16)))
        auth.chmod(0o600)
        os.environ.update(DISPLAY='127.0.0.1:' + num, XAUTHORITY=str(auth), GDK_BACKEND='x11',
                          LIBGL_ALWAYS_SOFTWARE='1',
                          XDG_DATA_HOME=str(profile / 'data'), XDG_CACHE_HOME=str(profile / 'cache'),
                          XDG_CONFIG_HOME=str(profile / 'config'), GTK_OVERLAY_SCROLLING='0')
        if composite:
            os.environ.pop('WEBKIT_DISABLE_COMPOSITING_MODE',None)
            os.environ['WEBKIT_FORCE_COMPOSITING_MODE']='1'
        else:
            os.environ['WEBKIT_DISABLE_COMPOSITING_MODE']='1'
        self.xserver = sp.Popen(['/usr/lib/xorg/Xorg', ':' + num, '-auth', str(auth), '-config',
                                 '/etc/X11/xorg.conf', '-nolisten', 'local', '-nolisten', 'unix',
                                 '-nolisten', 'inet6', '-listen', 'inet', '-pn', '-noreset',
                                 '-logfile', str(profile / 'xorg.log')],
                                env=dict(os.environ, LD_PRELOAD=str(shim)),
                                stdout=sp.DEVNULL, stderr=sp.DEVNULL)
        atexit.register(self.xserver.terminate)
        for _ in range(100):
            if sp.run(['xdpyinfo'], capture_output=True).returncode == 0:
                break
            if self.xserver.poll() is not None:
                raise RuntimeError('Xorg não iniciou. Consultar xorg.log do perfil.')
            time.sleep(.05)
        else:
            raise RuntimeError('Não foi possível conectar ao display virtual.')
        self.gtk, self.web = lib('gtk-3'), lib('webkit2gtk-4.1')
        self.jsc, self.gdk, self.pix = lib('javascriptcoregtk-4.1'), lib('gdk-3'), lib('gdk_pixbuf-2.0')
        self.gobj, self.glib = lib('gobject-2.0'), lib('glib-2.0')
        self.xlib, self.xt = lib('X11'), lib('Xtst')
        self.display = fun(self.xlib, 'XOpenDisplay', P, S)(None)
        fun(self.gtk, 'gtk_init', None, P, P)(None, None)
        self.window = fun(self.gtk, 'gtk_window_new', P, I)(0)
        self.view = fun(self.web, 'webkit_web_view_new', P)()
        fun(self.gtk, 'gtk_window_set_default_size', None, P, I, I)(self.window, width, height)
        fun(self.gtk, 'gtk_container_add', None, P, P)(self.window, self.view)
        fun(self.gtk, 'gtk_widget_show_all', None, P)(self.window)
        self.pump(.12)
        self.gtk_window = fun(self.gtk, 'gtk_widget_get_window', P, P)(self.view)
        xid = fun(self.gdk, 'gdk_x11_window_get_xid', C.c_ulong, P)(self.gtk_window)
        fun(self.xlib, 'XSetInputFocus', I, P, C.c_ulong, I, C.c_ulong)(self.display, xid, 2, 0)
        fun(self.xlib, 'XFlush', I, P)(self.display)
        fun(self.gtk, 'gtk_widget_grab_focus', None, P)(self.view)
        self.loop = fun(self.gtk, 'gtk_main_iteration_do', I, I)
        self.version = '.'.join(str(fun(self.web, 'webkit_get_' + s + '_version', U)())
                                for s in ('major', 'minor', 'micro'))

    def pump(self, seconds=.04):
        step = fun(self.gtk, 'gtk_main_iteration_do', I, I)
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            for _ in range(16):
                step(0)
            time.sleep(.002)

    def theme(self, dark):
        settings = fun(self.gtk, 'gtk_settings_get_default', P)()
        fun(self.gobj, 'g_object_set', None, P, S, I, P)(
            settings, b'gtk-application-prefer-dark-theme', int(dark), None)
        pref = 'true' if dark else 'false'
        self.wait('matchMedia("(prefers-color-scheme: dark)").matches === ' + pref)
        self.pump(.2)

    def files(self, download, upload):
        """Responde aos seletores nativos com um destino e uma origem de teste."""
        callbacks = []
        self._file_callbacks = callbacks
        chooser = C.CFUNCTYPE(I, P, P, P)
        destination = C.CFUNCTYPE(I, P, S, P)
        started = C.CFUNCTYPE(None, P, P, P)
        signal = fun(self.gobj, 'g_signal_connect_data', C.c_ulong, P, S, P, P, P, I)
        @chooser
        def select(view, request, unused):
            paths = (S * 2)(os.fsencode(upload), None)
            fun(self.web, 'webkit_file_chooser_request_select_files', None, P, C.POINTER(S))(request, paths)
            return 1
        @destination
        def decide(item, suggested, unused):
            fun(self.web, 'webkit_download_set_destination', None, P, S)(
                item, Path(download).resolve().as_uri().encode())
            return 1
        @started
        def downloading(ctx, item, unused):
            signal(item, b'decide-destination', C.cast(decide, P), None, None, 0)
        callbacks.extend([select, decide, downloading])
        context=fun(self.web, 'webkit_web_view_get_context', P, P)(self.view)
        signal(context, b'download-started', C.cast(downloading,P), None,None,0)
        signal(self.view,b'run-file-chooser',C.cast(select,P), None,None,0)

    def load(self, path):
        p = Path(path).resolve(strict=True)
        url = p.as_uri()
        fun(self.web, 'webkit_web_view_load_uri', None, P, S)(self.view, url.encode())
        self.pump(.4)
        self.wait('location.href===' + json.dumps(url) + ' && document.readyState==="complete"', 15)

    def js(self, expr):
        output = {}
        @CB
        def done(obj, result, unused):
            err = P()
            value = fun(self.web, 'webkit_web_view_evaluate_javascript_finish', P, P, P, C.POINTER(P))(obj, result, C.byref(err))
            if not value:
                class GError(C.Structure):
                    _fields_ = [('domain', U), ('code', I), ('message', S)]
                output['err'] = C.cast(err, C.POINTER(GError)).contents.message.decode() if err.value else 'JS sem resultado'
                if err.value:
                    fun(self.glib, 'g_error_free', None, P)(err)
                return
            ptr = fun(self.jsc, 'jsc_value_to_string', P, P)(value)
            try:
                output['v'] = C.string_at(ptr).decode()
            finally:
                fun(self.glib, 'g_free', None, P)(ptr)
                fun(self.gobj, 'g_object_unref', None, P)(value)
        script = 'JSON.stringify(((' + expr + ') ?? null))'
        fun(self.web, 'webkit_web_view_evaluate_javascript', None, P, S, L, S, S, P, CB, P)(
            self.view, script.encode(), -1, None, None, None, done, None)
        end = time.monotonic() + 20
        while not output and time.monotonic() < end:
            self.pump(.01)
        if 'v' not in output:
            raise RuntimeError(output.get('err', 'Timeout executando JavaScript'))
        return json.loads(output['v'])

    def wait(self, expr, seconds=8):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            value = self.js(expr)
            if value:
                return value
            self.pump(.05)
        raise TimeoutError(expr[:180])

    def size(self, width, height):
        fun(self.gtk, 'gtk_window_resize', None, P, I, I)(self.window, width, height)
        self.pump(.25)
        self.wait(f'innerWidth === {width} && innerHeight === {height}', 3)

    def key(self, key, shift=False, control=False):
        code_for = fun(self.xlib, 'XKeysymToKeycode', U, P, C.c_ulong)
        symbol = fun(self.xlib, 'XStringToKeysym', C.c_ulong, S)
        fire = fun(self.xt, 'XTestFakeKeyEvent', I, P, U, I, C.c_ulong)
        code = code_for(self.display, symbol(key.encode()))
        if not code:
            raise ValueError(key)
        mod = code_for(self.display, symbol(b'Shift_L'))
        ctrl = code_for(self.display, symbol(b'Control_L'))
        if control:
            fire(self.display, ctrl, 1, 0)
        if shift:
            fire(self.display, mod, 1, 0)
        fire(self.display, code, 1, 0)
        fire(self.display, code, 0, 0)
        if shift:
            fire(self.display, mod, 0, 0)
        if control:
            fire(self.display, ctrl, 0, 0)
        fun(self.xlib, 'XFlush', I, P)(self.display)
        self.pump(.08)

    def paste(self, text):
        atom = fun(self.gdk, 'gdk_atom_intern', P, S, I)(b'CLIPBOARD', 0)
        clipboard = fun(self.gtk, 'gtk_clipboard_get', P, P)(atom)
        fun(self.gtk, 'gtk_clipboard_set_text', None, P, S, I)(clipboard, text.encode(), -1)
        self.key('v', control=True)

    def focus(self, selector):
        target='[...document.querySelectorAll('+json.dumps(selector)+')].find(e=>e.getClientRects().length)'
        self.wait('!!'+target)
        self.js('void '+target+'.focus()')
        self.wait('document.activeElement==='+target)

    def press(self, selector):
        self.focus(selector)
        self.key('Return')

    def fill(self, selector, text):
        self.focus(selector)
        self.key('a', control=True)
        if text:
            self.paste(text)
        else:
            self.key('BackSpace')

    def click(self, selector):
        element = f'document.querySelector({json.dumps(selector)})'
        coords = self.js('(() => { const e=' + element + '; e.scrollIntoView({block:"center"}); const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()')
        x, y = I(), I()
        fun(self.gdk, 'gdk_window_get_origin', I, P, C.POINTER(I), C.POINTER(I))(self.gtk_window, C.byref(x), C.byref(y))
        fun(self.xt, 'XTestFakeMotionEvent', I, P, I, I, I, C.c_ulong)(self.display, -1, x.value+int(coords[0]), y.value+int(coords[1]), 0)
        button = fun(self.xt, 'XTestFakeButtonEvent', I, P, U, I, C.c_ulong)
        button(self.display, 1, 1, 0)
        button(self.display, 1, 0, 0)
        fun(self.xlib, 'XFlush', I, P)(self.display)
        self.pump(.12)

    def png(self, path):
        self.pump(.35)
        w, h = self.js('[innerWidth,innerHeight]')
        img = fun(self.gdk, 'gdk_pixbuf_get_from_window', P, P, I, I, I, I)(self.gtk_window, 0, 0, w, h)
        err = P()
        if not img or not fun(self.pix, 'gdk_pixbuf_savev', I, P, S, S, P, P, C.POINTER(P))(
            img, os.fsencode(path), b'png', None, None, C.byref(err)):
            raise RuntimeError('Falha ao capturar a janela')
        fun(self.gobj, 'g_object_unref', None, P)(img)

    def close(self):
        fun(self.gtk, 'gtk_widget_destroy', None, P)(self.window)
        self.pump(.35)
        fun(self.xlib, 'XCloseDisplay', I, P)(self.display)
        self.xserver.terminate()
        self.xserver.wait(5)
        atexit.unregister(self.xserver.terminate)
