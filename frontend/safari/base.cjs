const { Builder, Capabilities, By, Key, until } = require('selenium-webdriver');
const { spawn } = require('child_process');
const fs = require('fs');
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
exports.espera = espera;
exports.Key = Key;
exports.By = By;
exports.abrir = async function (n, w = 900, h = 1040) {
  const disp = `:${50 + n}`,
    porta = 4500 + n;
  const x = spawn('Xvfb', [disp, '-screen', '0', `${w}x${h}x24`], { stdio: 'ignore' });
  await espera(500);
  const d = spawn('WebKitWebDriver', [`--port=${porta}`], {
    stdio: 'ignore',
    env: {
      ...process.env,
      DISPLAY: disp,
      GDK_BACKEND: 'x11',
      LIBGL_ALWAYS_SOFTWARE: '1',
      WEBKIT_DISABLE_DMABUF_RENDERER: '1',
      no_proxy: '*',
      NO_PROXY: '*',
      HTTP_PROXY: '',
      HTTPS_PROXY: '',
      http_proxy: '',
      https_proxy: '',
      LANG: 'C.UTF-8',
    },
  });
  await espera(500);
  const c = new Capabilities();
  c.set('browserName', 'MiniBrowser');
  // O certificado do ensaio é feito na hora.
  c.set('acceptInsecureCerts', true);
  c.set('webkitgtk:browserOptions', {
    binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',
    args: ['--automation', `--user-agent=${UA}`],
  });
  const nav = await new Builder()
    .usingServer(`http://127.0.0.1:${porta}`)
    .withCapabilities(c)
    .build();
  await nav.manage().window().setRect({ x: 0, y: 0, width: w, height: h });
  return {
    nav,
    fechar: async () => {
      await nav.quit().catch(() => {});
      d.kill();
      x.kill();
    },
  };
};
