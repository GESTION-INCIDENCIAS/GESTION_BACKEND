import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import { describe, it, before, after } from 'mocha';
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4200';
const EMAIL = 'admin@empresa.com';
const PASSWORD_OK = 'prueba123';
const PASSWORD_MAL = 'incorrecta';

const screenshot = async (driver, name) => {
  try {
    if (!fs.existsSync(SCREENSHOTS_DIR)) {
      fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    }
    const image = await driver.takeScreenshot();
    const file = path.join(SCREENSHOTS_DIR, `${Date.now()}_${name}.png`);
    fs.writeFileSync(file, image, 'base64');
    console.log(`  Captura guardada: ${file}`);
  } catch (e) {
    console.warn('  No se pudo guardar captura:', e.message);
  }
};

const llenarLogin = async (driver, email, password) => {
  await driver.get(`${FRONTEND_URL}/login`);
  await driver.sleep(2000);

  const emailInput = await driver.wait(
    until.elementLocated(By.css('input[type="email"]')),
    10000
  );
  await emailInput.clear();
  await emailInput.sendKeys(email);

  const passInput = await driver.findElement(By.css('input[type="password"]'));
  await passInput.clear();
  await passInput.sendKeys(password);

  const submitBtn = await driver.findElement(By.css('button[type="submit"]'));
  await submitBtn.click();
};

describe('E2E - Login de Gestion de Incidencias', () => {
  let driver;

  before(async () => {
    const options = new chrome.Options();
    options.addArguments('--start-maximized');
    options.addArguments('--disable-notifications');

    driver = await new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .build();

    await driver.manage().setTimeouts({ implicit: 10000 });
  });

  after(async () => {
    if (driver) await driver.quit();
  });

  it('CP-01: login exitoso entra al dashboard', async () => {
    await llenarLogin(driver, EMAIL, PASSWORD_OK);
    await driver.sleep(3500);

    const currentUrl = await driver.getCurrentUrl();
    await screenshot(driver, 'CP-01-login-exitoso');

    assert.ok(
      currentUrl.includes('/dashboard'),
      `URL esperada con /dashboard, se obtuvo: ${currentUrl}`
    );

    console.log('  CP-01 OK - URL final:', currentUrl);
  });

  it('CP-02: login con password incorrecta muestra error', async () => {
    await llenarLogin(driver, EMAIL, PASSWORD_MAL);
    await driver.sleep(3000);

    const bodyText = await driver.findElement(By.css('body')).getText();
    await screenshot(driver, 'CP-02-login-fallido');

    const tieneError =
      bodyText.toLowerCase().includes('credenciales') ||
      bodyText.toLowerCase().includes('incorrecta') ||
      bodyText.toLowerCase().includes('invalido') ||
      bodyText.toLowerCase().includes('inválido');

    assert.ok(tieneError, 'No se mostro mensaje de error en el login fallido');
    console.log('  CP-02 OK - Mensaje de error mostrado');
  });

  it('CP-03: bloqueo de cuenta tras 5 intentos fallidos', async () => {
    for (let i = 1; i <= 5; i++) {
      await llenarLogin(driver, EMAIL, PASSWORD_MAL);
      await driver.sleep(1500);
      console.log(`  Intento fallido ${i}/5 enviado`);
    }

    await llenarLogin(driver, EMAIL, PASSWORD_OK);
    await driver.sleep(3000);

    const bodyText = await driver.findElement(By.css('body')).getText();
    await screenshot(driver, 'CP-03-cuenta-bloqueada');

    const tieneBloqueo =
      bodyText.toLowerCase().includes('bloqueada') ||
      bodyText.toLowerCase().includes('bloqueado');

    assert.ok(tieneBloqueo, 'No se mostro mensaje de cuenta bloqueada');
    console.log('  CP-03 OK - Cuenta bloqueada correctamente');
  });
});